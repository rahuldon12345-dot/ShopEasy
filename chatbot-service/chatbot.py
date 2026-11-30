import logging
import re
from datetime import datetime
from typing import Any, Dict, List, Optional

import requests

import nlu
from config import Config
from nlu import ItemRequest

logger = logging.getLogger(__name__)

MAX_QTY = 99
MAX_SESSIONS = 500

_YES = re.compile(r"^(?:yes|y|yeah|yep|yup|sure|ok|okay|confirm|do it|go ahead|please do|add it|absolutely)\b")

HELP_TEXT = (
    "🤖 Here's what I can help with:\n"
    "- Add to cart: 'add 2 gaming mouse to cart', 'add a usb hub and a webcam'\n"
    "- Remove from cart: 'remove headphones from cart', 'remove 1 phone case'\n"
    "- Change quantity: 'change usb hub to 3'\n"
    "- Empty cart: 'empty my cart'\n"
    "- View cart: 'show my cart'\n"
    "- Search products: 'show me keyboards'\n"
    "- Browse categories: 'show electronics'\n"
    "- Budget filter: 'products under $30'\n"
    "- Product price: 'how much is the webcam'"
)


class ShoppingAssistant:
    """
    Rule-based shopping assistant that queries the ShopEasy backend directly.
    Cart commands are parsed by the `nlu` module (fuzzy matching, quantities,
    multiple items, follow-up replies). Anything else falls back to an LLM.
    """

    def __init__(self):
        self.history: List[Dict[str, str]] = []
        self._product_catalog: str = ""  # populated lazily for llama context
        self._sessions: Dict[str, Dict[str, Any]] = {}
        logger.info("ShoppingAssistant initialized (rule-based + llama3).")

    # ------------------------------------------------------------------ state

    def _state(self, session_id: str) -> Dict[str, Any]:
        if session_id not in self._sessions:
            if len(self._sessions) >= MAX_SESSIONS:
                self._sessions.pop(next(iter(self._sessions)))
            self._sessions[session_id] = {"pending": None, "last": None, "changed": False}
        return self._sessions[session_id]

    # ------------------------------------------------------------ backend I/O

    def _request(self, method: str, path: str, **kwargs):
        """Returns (status_code | None, json_dict). None means backend unreachable."""
        try:
            resp = requests.request(method, f"{Config.BACKEND_API_URL}{path}", timeout=5, **kwargs)
        except requests.RequestException as e:
            logger.error(f"Backend request failed ({method} {path}): {e}")
            return None, {}
        try:
            data = resp.json()
        except ValueError:
            data = {}
        return resp.status_code, data

    def _all_products(self) -> Optional[list]:
        """All products, or None if the backend is unreachable."""
        status, data = self._request("GET", "/products")
        if status != 200:
            return None
        return data if isinstance(data, list) else data.get("products", [])

    def _search(self, products: list, term: str) -> list:
        ranked = nlu.rank_matches(term, products)
        if ranked:
            return [p for _, p in ranked]
        q = set(nlu.name_tokens(term))
        out = []
        for p in products:
            hay = set(nlu.name_tokens(
                " ".join([p.get("name", ""), p.get("description", "") or "", p.get("category", "") or ""])
            ))
            if q & hay:
                out.append(p)
        return out

    def _get_products(self, search: str = None, category: str = None) -> list:
        """Fetch products from the backend API and filter locally."""
        products = self._all_products() or []
        if category:
            products = [p for p in products if p.get("category", "").lower() == category.lower()]
        if search:
            products = self._search(products, search)
        return products

    def _get_cart(self) -> Optional[list]:
        """Current cart items, or None if the backend is unreachable."""
        status, data = self._request("GET", "/cart")
        if status != 200:
            return None
        return data if isinstance(data, list) else data.get("items", [])

    def _add_to_cart(self, product_id: int, quantity: int = 1) -> dict:
        status, data = self._request("POST", "/cart", json={"product_id": product_id, "quantity": quantity})
        return {"ok": status == 200, "data": data}

    def _remove_from_cart(self, cart_id: int) -> dict:
        status, data = self._request("DELETE", f"/cart/{cart_id}")
        return {"ok": status == 200, "data": data}

    def _update_cart_item(self, cart_id: int, quantity: int) -> dict:
        status, data = self._request("PUT", f"/cart/{cart_id}", json={"quantity": quantity})
        return {"ok": status == 200, "data": data}

    def _clear_cart(self) -> dict:
        status, data = self._request("POST", "/cart/checkout/process")
        return {"ok": status == 200, "data": data}

    # -------------------------------------------------------------- formatting

    def _format_product(self, p: dict) -> str:
        emoji = p.get("emoji", "")
        name = p.get("name", "")
        price = p.get("price", "")
        stock = p.get("stock", 0)
        category = p.get("category", "")
        availability = "In stock" if stock > 0 else "Out of stock"
        return f"{emoji} {name} — ${price} ({category}) [{availability}]"

    @staticmethod
    def _pid(item: dict):
        return item.get("product_id", item.get("id"))

    def _label(self, item: dict) -> str:
        if "cart_id" in item:
            return f"{item.get('emoji', '')} {item.get('name', '')} (x{item.get('quantity', 1)} in cart)".strip()
        return self._format_product(item)

    # --------------------------------------------------------------- entry point

    def chat(self, message: str, session_id: str = "default") -> Dict[str, Any]:
        st = self._state(session_id)
        st["changed"] = False
        self.history.append({"role": "user", "content": message})

        try:
            response = self._handle(message, st)
        except Exception:
            logger.exception("Unhandled error while processing message")
            st["pending"] = None
            response = "😕 Sorry, something went wrong on my side. Please try again."

        self.history.append({"role": "assistant", "content": response})
        return {"status": "success", "response": response, "cart_updated": st["changed"]}

    def _handle(self, message: str, st: dict) -> str:
        reply = self._handle_pending(message, st)
        if reply is not None:
            return reply

        intent = nlu.parse_cart_intent(message)
        if intent:
            reply = self._handle_intent(intent, st)
            if reply is not None:
                return reply

        return self._handle_general(message.lower().strip())

    # ------------------------------------------------------------ cart intents

    def _handle_intent(self, intent: nlu.CartIntent, st: dict) -> Optional[str]:
        if intent.action == "help":
            return HELP_TEXT

        if intent.action == "clear":
            cart = self._get_cart()
            if cart is None:
                return "⚠️ I can't reach the store right now. Please try again in a moment."
            if not cart:
                return "🛒 Your cart is already empty."
            if self._clear_cart()["ok"]:
                st["changed"] = True
                st["last"] = None
                return "🗑️ Your cart has been emptied successfully."
            return "❌ Couldn't clear your cart. Please try again."

        if not intent.strong:
            return self._handle_weak_add(intent, st)

        return self._process_items(intent.action, intent.items, st)

    def _handle_weak_add(self, intent: nlu.CartIntent, st: dict) -> Optional[str]:
        """'I want a gaming mouse' - show the product and ask, instead of silently adding."""
        if intent.action != "add" or len(intent.items) != 1 or not intent.items[0].term:
            return None
        req = intent.items[0]
        products = self._all_products()
        if not products:
            return None
        status, cands = nlu.resolve(req.term, products)
        if status != "one":
            return None
        p = cands[0]
        qty = req.qty or 1
        st["pending"] = {"type": "confirm_add", "product": p, "qty": qty}
        return f"{self._format_product(p)}\nWant me to add {qty}x to your cart? (yes / no)"

    def _process_items(self, action: str, reqs: List[ItemRequest], st: dict) -> str:
        replies: List[str] = []
        queue = list(reqs)
        while queue:
            req = queue.pop(0)
            out = self._process_one(action, req, st)
            if isinstance(out, tuple):
                msg, pending = out
                pending.update({"action": action, "queue": queue, "req": req, "tries": 0})
                st["pending"] = pending
                replies.append(msg)
                break
            replies.append(out)
        return "\n".join(replies)

    def _choose_prompt(self, term: str, options: List[dict], verb: str, intro: str = None):
        lines = [f"{i + 1}. {self._label(o)}" for i, o in enumerate(options)]
        intro = intro or f"🔍 '{term}' matches more than one item. Which one do you want to {verb}?"
        msg = intro + "\n" + "\n".join(lines) + "\n\nReply with a number (or 'cancel')."
        return msg, {"type": "choose", "options": options}

    def _process_one(self, action: str, req: ItemRequest, st: dict):
        """Returns a reply string, or (reply, pending_dict) when the user must answer."""
        verb = {"add": "add", "remove": "remove", "set": "change"}[action]

        if req.qty is not None and (req.qty > MAX_QTY or (req.qty < 1 and action != "set")):
            return f"⚠️ Please pick a quantity between 1 and {MAX_QTY}."
        if action == "set" and req.qty is not None and req.qty > MAX_QTY:
            return f"⚠️ Please pick a quantity between 0 and {MAX_QTY}."

        if not req.term and not req.ref:
            return (
                f"🤔 Which product would you like to {verb}?",
                {"type": "need_product"},
            )

        cart = self._get_cart()
        if cart is None:
            return "⚠️ I can't reach the store right now. Please try again in a moment."

        # "it" / "that" -> last product we talked about
        if req.ref:
            last = st.get("last")
            if not last:
                return (f"🤔 Which product would you like to {verb}?", {"type": "need_product"})
            term_item = next((i for i in cart if self._pid(i) == last["product_id"]), None)
            if action == "remove":
                if not term_item:
                    return f"😕 {last['name']} isn't in your cart."
                return self._apply(action, req, term_item, st)
            products = self._all_products()
            if products is None:
                return "⚠️ I can't reach the store right now. Please try again in a moment."
            product = next((p for p in products if self._pid(p) == last["product_id"]), None)
            if not product:
                return f"😕 I couldn't find {last['name']} any more."
            return self._apply(action, req, term_item or product, st)

        # --- remove: look inside the cart only
        if action == "remove":
            return self._resolve_and_apply(action, req, cart, st, verb, in_cart=True, cart=cart)

        # --- set quantity: prefer the cart, else fall back to adding
        if action == "set":
            status, _ = nlu.resolve(req.term, cart)
            if status in ("one", "many"):
                return self._resolve_and_apply(action, req, cart, st, verb, in_cart=True, cart=cart)
            req = ItemRequest(req.term, req.qty or 1)

        # --- add (or set -> add)
        products = self._all_products()
        if products is None:
            return "⚠️ I can't reach the store right now. Please try again in a moment."
        return self._resolve_and_apply("add" if action == "set" else action, req, products, st, verb,
                                       in_cart=False, cart=cart)

    def _resolve_and_apply(self, action, req, items, st, verb, in_cart, cart):
        status, cands = nlu.resolve(req.term, items)

        if status == "one":
            return self._apply(action, req, cands[0], st, cart)

        if status == "many":
            # exact (case-insensitive) name wins
            exact = [c for c in cands if c.get("name", "").lower() == req.term.lower()]
            if len(exact) == 1:
                return self._apply(action, req, exact[0], st, cart)
            return self._choose_prompt(req.term, cands[:5], verb)

        if status == "partial":
            return self._choose_prompt(
                req.term, cands, verb,
                intro=f"🤔 I couldn't find an exact match for '{req.term}'. Did you mean one of these?",
            )

        # nothing found
        if in_cart:
            if not cart:
                return "🛒 Your cart is empty. Nothing to remove."
            names = ", ".join(i.get("name", "") for i in cart)
            return f"😕 '{req.term}' isn't in your cart.\nYour cart contains: {names}."
        near = nlu.suggest(req.term, items)
        if near:
            return self._choose_prompt(
                req.term, near, verb,
                intro=f"🤔 I couldn't find '{req.term}'. Did you mean one of these?",
            )
        return f"😕 I couldn't find any product matching '{req.term}'. Try 'show all products' to browse."

    # ---------------------------------------------------------- cart operations

    def _apply(self, action: str, req: ItemRequest, item: dict, st: dict, cart: list = None) -> str:
        st["last"] = {"product_id": self._pid(item), "name": item.get("name", "")}
        if action == "add":
            return self._do_add(item, req.qty or 1, st, cart)
        if action == "remove":
            return self._do_remove(item, req, st)
        return self._do_set(item, req.qty, st)

    def _do_add(self, p: dict, quantity: int, st: dict, cart: list = None) -> str:
        name, emoji = p.get("name", ""), p.get("emoji", "")
        stock = int(p.get("stock", 0) or 0)
        if stock <= 0:
            return f"❌ Sorry, {emoji} {name} is currently out of stock."

        if cart is None:
            cart = self._get_cart() or []
        pid = self._pid(p)
        in_cart = next((i for i in cart if self._pid(i) == pid), None)
        already = int(in_cart.get("quantity", 0)) if in_cart else 0
        total_after = already + quantity

        if total_after > stock:
            if already:
                room = stock - already
                tail = f"You can add up to {room} more." if room > 0 else "You already have all available stock in your cart."
                return (
                    f"⚠️ Can't add {quantity}x {name}.\n"
                    f"You already have {already} in your cart and only {stock} are in stock.\n{tail}"
                )
            return f"⚠️ Can't add {quantity}x {name}. Only {stock} in stock."

        result = self._add_to_cart(pid, quantity)
        if result["ok"]:
            st["changed"] = True
            return (
                f"✅ Added {quantity}x {emoji} {name} (${p.get('price', '')}) to your cart!\n"
                f"Cart now has {total_after}x {name}."
            )
        err = result["data"].get("error", "the store didn't respond")
        return f"❌ Couldn't add {name} to cart: {err}"

    def _do_remove(self, item: dict, req: ItemRequest, st: dict) -> str:
        cur = int(item.get("quantity", 1))
        name, emoji = item.get("name", ""), item.get("emoji", "")
        qty = None if req.all_flag else req.qty

        if qty is None or qty >= cur:
            result = self._remove_from_cart(item["cart_id"])
            if not result["ok"]:
                return f"❌ Couldn't remove {name} from your cart."
            st["changed"] = True
            note = f" (you only had {cur})" if qty and qty > cur else ""
            return f"🗑️ Removed all {cur}x {emoji} {name} from your cart{note}."

        new_qty = cur - qty
        result = self._update_cart_item(item["cart_id"], new_qty)
        if result["ok"]:
            st["changed"] = True
            return f"✅ Removed {qty}x {emoji} {name} from your cart.\n{new_qty}x {name} still in cart."
        return f"❌ Couldn't update {name} in your cart."

    def _do_set(self, item: dict, qty: Optional[int], st: dict) -> str:
        name, emoji = item.get("name", ""), item.get("emoji", "")
        if qty is None:
            return f"🤔 What quantity of {name} do you want? e.g. 'change {name.lower()} to 3'."
        if qty == 0:
            result = self._remove_from_cart(item["cart_id"])
            if result["ok"]:
                st["changed"] = True
                return f"🗑️ Removed {emoji} {name} from your cart."
            return f"❌ Couldn't remove {name} from your cart."
        stock = int(item.get("stock", 0) or 0)
        if stock and qty > stock:
            return f"⚠️ Only {stock} {name} in stock."
        result = self._update_cart_item(item["cart_id"], qty)
        if result["ok"]:
            st["changed"] = True
            return f"✅ Updated: you now have {qty}x {emoji} {name} in your cart."
        err = result["data"].get("error", "unknown error")
        return f"❌ Couldn't update {name}: {err}"

    # ------------------------------------------------------ follow-up replies

    def _handle_pending(self, raw: str, st: dict) -> Optional[str]:
        pend = st.get("pending")
        if not pend:
            return None

        if nlu.is_cancel(raw):
            st["pending"] = None
            return "👍 No problem, cancelled."

        kind = pend["type"]

        if kind == "confirm_add":
            st["pending"] = None
            if _YES.match(nlu.normalize(raw)):
                return self._do_add(pend["product"], pend["qty"], st)
            return None  # treat as a brand new message

        if kind == "choose":
            idx = nlu.parse_choice(raw, pend["options"])
            if idx is not None:
                st["pending"] = None
                first = self._apply(pend["action"], pend["req"], pend["options"][idx], st)
                rest = self._process_items(pend["action"], pend["queue"], st) if pend["queue"] else ""
                return first + ("\n" + rest if rest else "")
            if nlu.parse_cart_intent(raw) is not None:
                st["pending"] = None
                return None
            pend["tries"] += 1
            if pend["tries"] >= 2:
                st["pending"] = None
                return None
            return f"🤔 Please reply with a number from 1 to {len(pend['options'])}, or say 'cancel'."

        if kind == "need_product":
            if nlu.parse_cart_intent(raw) is not None:
                st["pending"] = None
                return None
            items = nlu.parse_items(raw)
            st["pending"] = None
            if not items:
                return None
            old: ItemRequest = pend["req"]
            if items[0].qty is None:
                items[0].qty = old.qty
            return self._process_items(pend["action"], items + pend["queue"], st)

        st["pending"] = None
        return None

    # ---------------------------------------------------- non-cart conversation

    @staticmethod
    def _strip_words(text: str, words: List[str]) -> str:
        pattern = r"\b(?:" + "|".join(re.escape(w) for w in sorted(words, key=len, reverse=True)) + r")\b"
        return re.sub(r"\s+", " ", re.sub(pattern, " ", text)).strip(" ?.,!")

    def _handle_general(self, msg: str) -> str:
        # Greetings — whole word match only to avoid false positives
        if re.search(r'\b(hello|hi|hey|howdy|greetings)\b', msg):
            return (
                "👋 Hey there! Welcome to ShopEasy! I can help you:\n"
                "- 🔍 Search products: 'show me headphones'\n"
                "- 🛒 Add to cart: 'add wireless headphones to cart'\n"
                "- 🗑️ Remove from cart: 'remove keyboard from cart'\n"
                "- 📂 Browse categories: 'show electronics'\n"
                "- 💰 Budget filter: 'products under $30'\n"
                "- 🧾 View cart: 'show my cart'\n\n"
                "What are you looking for today?"
            )

        # Cart
        if any(w in msg for w in ["cart", "basket", "my order", "what's in my cart"]):
            items = self._get_cart()
            if items is None:
                return "⚠️ I can't reach the store right now. Please try again in a moment."
            if not items:
                return "🛒 Your cart is currently empty. Want me to help you find something?"
            lines = [f"- {i.get('name', 'Item')} x{i.get('quantity', 1)} (${i.get('price', '')})" for i in items]
            total = sum(float(i.get("price", 0)) * int(i.get("quantity", 1)) for i in items)
            return "🛒 Your cart:\n" + "\n".join(lines) + f"\n\nTotal: ${total:.2f}"

        # Budget / price queries
        if re.search(r"\b(under|less than|below|cheap|budget|affordable)\b", msg):
            nums = re.findall(r'\d+\.?\d*', msg)
            budget = float(nums[0]) if nums else 30.0
            products = self._get_products()
            filtered = [p for p in products if float(p.get("price", 999)) <= budget]
            if filtered:
                lines = [self._format_product(p) for p in filtered[:6]]
                return f"💰 Products under ${budget:.0f}:\n" + "\n".join(lines)
            return f"😕 No products found under ${budget:.0f}."

        # Category browsing
        categories = {"electronics": "Electronics", "office": "Office", "accessories": "Accessories"}
        for key, cat in categories.items():
            if key in msg:
                products = self._get_products(category=cat)
                if products:
                    lines = [self._format_product(p) for p in products[:8]]
                    return f"📂 {cat} products:\n" + "\n".join(lines)
                return f"No products found in {cat}."

        # All products
        if any(w in msg for w in ["all products", "everything", "what do you sell", "show all", "list products"]):
            products = self._get_products()
            if products:
                lines = [self._format_product(p) for p in products]
                return "🛍️ All products:\n" + "\n".join(lines)
            return "Couldn't load products right now."

        # Specific product search
        search_triggers = ["show", "find", "search", "looking for", "do you have", "do you sell",
                           "do you carry", "got any", "recommend", "suggest"]
        polite_search = re.match(
            r"^(?:can|could|would|will)\s+you\s+(?:please\s+)?(?:show|find|search|recommend|suggest)"
            r"|^do\s+you\s+(?:have|sell|carry)", msg)
        starts_question = any(msg.startswith(w) for w in [
            "what", "which", "why", "how", "when", "where", "who", "is ", "are ", "do ", "does ",
            "can ", "could ", "would ", "should "])
        is_search_question = starts_question and not polite_search
        if not is_search_question and any(t in msg for t in search_triggers):
            term = self._strip_words(msg, search_triggers + [
                "me", "a", "an", "the", "some", "any", "please", "i want", "i need", "i am looking for",
                "i'm looking for", "im looking for", "for", "you", "can", "could", "would", "will"])
            if term:
                products = self._get_products(search=term)
                if products:
                    lines = [self._format_product(p) for p in products[:5]]
                    return f"🔍 Results for '{term}':\n" + "\n".join(lines)
                return f"😕 No products found for '{term}'. Try browsing by category: Electronics, Office, or Accessories."

        # Price of a specific item
        if re.search(r"\b(price|cost|how much)\b", msg):
            term = self._strip_words(msg, ["price", "cost", "how much", "is", "the", "of", "for", "does",
                                           "what", "whats", "what's", "a", "an", "it"])
            if term:
                products = self._get_products(search=term)
                if products:
                    p = products[0]
                    return f"{p.get('emoji', '')} {p.get('name')} costs ${p.get('price')}."
            return "Could you tell me which product you'd like the price for?"

        # Help
        if any(w in msg for w in ["help", "what can you do", "options", "commands"]):
            return HELP_TEXT

        # Goodbye
        if any(w in msg for w in ["bye", "goodbye", "see you", "thanks", "thank you"]):
            return "👋 Thanks for shopping at ShopEasy! Come back anytime. 😊"

        # --- Instant answers for common out-of-box questions (no LLM needed) ---
        now = datetime.now()

        if re.search(r'\bdate\b|\btoday\b|\btodays\b', msg):
            return f"📅 Today is {now.strftime('%A, %B %d, %Y')}."

        if re.search(r'\btime\b|\bclock\b', msg) and re.search(r'\b(what|current|now|tell)\b', msg):
            return f"🕐 Current time is {now.strftime('%I:%M %p')}."

        if re.search(r'\b(what day|which day|day is it|day today)\b', msg):
            return f"📅 Today is {now.strftime('%A, %B %d, %Y')}."

        if re.search(r'\b(who are you|what are you|your name|are you a bot|are you ai|are you human)\b', msg):
            return "🤖 I'm ShopEasy Assistant, your AI-powered shopping helper! I can help you find products, manage your cart, and answer questions about the store."

        if re.search(r'\b(weather|temperature|forecast)\b', msg):
            return "🌤️ I don't have access to live weather data, but I can help you find great products! Try 'show all products' or ask me anything about the store."

        if re.search(r'\b(joke|funny|laugh|humor)\b', msg):
            return "😄 Why did the shopping cart break up with the checkout? Because it felt too much pressure! 🛒\n\nNow, can I help you find something great today?"

        # Fallback — try a generic product search only for short non-question phrases
        is_question = starts_question or "?" in msg
        if not is_question and len(msg.split()) <= 4:
            products = self._get_products(search=msg)
            if products:
                lines = [self._format_product(p) for p in products[:5]]
                return "🔍 Here's what I found:\n" + "\n".join(lines)

        # Final fallback — hand off to llama3
        return self._ask_llama(msg)

    def _ask_llama(self, user_message: str) -> str:
        """Send message to llama3 via Ollama — optimised for speed on CPU."""
        if not self._product_catalog:
            products = self._get_products()
            if products:
                self._product_catalog = ", ".join(f"{p['name']} ${p['price']}" for p in products)

        system_prompt = (
            "You are ShopEasy Assistant. Be concise (max 3 sentences). "
            f"Store products: {self._product_catalog}. "
            "You cannot change the cart yourself and must never claim to have added or removed items. "
            "For cart actions tell users to say: 'add X to cart', 'remove X from cart', 'show my cart'."
        )

        recent = self.history[-4:] if len(self.history) > 4 else self.history
        messages = [{"role": "system", "content": system_prompt}] + recent

        fallback = ("🤔 I'm not sure about that. Try: 'add X to cart', 'remove X from cart', 'show my cart', "
                    "search products, or browse categories (Electronics/Office/Accessories).")
        try:
            resp = requests.post(
                Config.OLLAMA_API_URL,
                json={
                    "model": Config.LLM_MODEL,
                    "messages": messages,
                    "stream": False,
                    "options": {"num_predict": 150, "temperature": 0.7, "num_ctx": 512},
                },
                timeout=60,
            )
            resp.raise_for_status()
            return resp.json().get("message", {}).get("content") or fallback
        except requests.exceptions.ConnectionError:
            logger.error("Could not connect to Ollama API")
            return fallback
        except Exception as e:
            logger.error(f"Ollama error: {e}")
            return fallback

    def get_conversation_history(self) -> List[Dict[str, str]]:
        return self.history

    def clear_conversation(self):
        self.history = []
        self._sessions.clear()
        logger.info("Conversation history cleared.")

    def add_context(self, user_id: str, cart_items: list, preferences: dict):
        logger.info(f"Context received for user {user_id}.")
