"""
Lightweight natural-language helpers for the ShopEasy cart assistant.

Pure functions only (no network / no state) so they are easy to test:
  - parse_cart_intent(): detect add / remove / set-quantity / clear intents
  - rank_matches() / resolve(): fuzzy product-name matching
  - parse_choice() / is_cancel(): understand replies to "which one?" prompts
"""

import re
from dataclasses import dataclass, field
from difflib import SequenceMatcher
from typing import Any, Dict, List, Optional, Tuple

# ---------------------------------------------------------------- vocabulary

NUMBER_WORDS = {
    "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6,
    "seven": 7, "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12,
    "thirteen": 13, "fourteen": 14, "fifteen": 15, "sixteen": 16,
    "seventeen": 17, "eighteen": 18, "nineteen": 19, "twenty": 20,
}
ORDINALS = {
    "first": 1, "1st": 1, "second": 2, "2nd": 2, "third": 3, "3rd": 3,
    "fourth": 4, "4th": 4, "fifth": 5, "5th": 5, "sixth": 6, "6th": 6,
}
# words that carry no product meaning
STOP = {
    "the", "a", "an", "my", "some", "of", "pcs", "pc", "piece", "pieces",
    "unit", "units", "item", "items", "product", "products", "please", "pls",
    "plz", "for", "me", "to", "into", "in", "from", "also", "just", "kindly",
    "thanks", "thank", "you", "now", "again", "more", "extra", "additional",
    "another", "each", "copies", "copy", "x", "something", "anything", "stuff", "thing",
    "things", "quantity", "qty", "can", "could", "would", "will",
    "i", "lets", "let", "us", "want", "need", "like", "id", "ill", "with",
}
ALL_WORDS = {"all", "both", "every", "everything", "entire", "whole"}
REF_WORDS = {"it", "that", "this", "them", "those", "these"}
CLEAR_VERBS = {"empty", "clear", "wipe", "reset", "flush", "purge"}
REMOVE_WORDS = {"remove", "delete", "drop", "discard", "take", "out", "get",
                "rid", "of", "cancel"}

_CART_PREP = re.compile(
    r"\b(?:to|into|in|inside|from|out of|off|on)\s+(?:(?:my|the|your|our)\s+)?"
    r"(?:(?:shopping|online)\s+)?(?:cart|basket|trolley)\b"
)
_CART_BARE = re.compile(r"\b(?:(?:my|the)\s+)?(?:shopping\s+)?(?:cart|basket|trolley)\b")

_STRONG_VERBS = re.compile(
    r"\b(?:(?P<remove>remove|delete|take\s+out|take\s+off|get\s+rid\s+of|discard|"
    r"eliminate|subtract|deduct|minus)"
    r"|(?P<add>add|put|buy|purchase|include|insert|append|throw\s+in|pop\s+in))\b"
)
_WEAK_VERBS = re.compile(
    r"\b(?:(?P<remove>drop|cancel|ditch)"
    r"|(?P<add>(?:i\s+)?(?:want|need|wanna)(?:\s+to\s+(?:buy|get|order|purchase|have))?"
    r"|(?:i\s+would\s+like|id\s+like|ill\s+take|i\s+will\s+take)"
    r"|(?:get|grab|order|gimme)(?:\s+me)?))\b"
)
_SET_QTY = re.compile(
    r"^(?:(?:please|can you|could you|would you|i want to|i would like to|id like to|"
    r"i need to|lets)\s+)*(?:change|update|set|make|modify|adjust|edit)\s+(?:the\s+)?"
    r"(?:(?:quantity|qty|number|amount|count)\s+(?:of\s+)?)?(?P<term>.+?)\s+"
    r"(?:to\s+|as\s+)?(?P<qty>\d+)\s*(?:pcs|pieces|units|items)?$"
)
_QUESTION_START = re.compile(r"^(?:what|which|why|where|when|who|whom|whose|is|are|does|do|did)\b")
_HOW_TO = re.compile(r"^(?:how\s+(?:do|can|could|would|to)|can\s+you\s+(?:explain|tell))\b")
_CANCEL = re.compile(
    r"^(?:no|nope|nah|cancel|never\s*mind|nvm|stop|forget\s+it|skip|none|neither|abort)\b"
)


# ---------------------------------------------------------------- data types

@dataclass
class ItemRequest:
    term: str = ""                       # product words (may be empty)
    qty: Optional[int] = None            # None -> not specified
    all_flag: bool = False               # "all", "both", "everything"
    ref: bool = False                    # "it" / "that" / "them"
    preselected: Optional[Dict[str, Any]] = None


@dataclass
class CartIntent:
    action: str                          # add | remove | set | clear | help
    items: List[ItemRequest] = field(default_factory=list)
    strong: bool = True                  # weak intents may fall through to search


# ---------------------------------------------------------------- text utils

def normalize(text: str) -> str:
    t = text.lower().replace("\u2019", "'").replace("'", "")
    t = t.replace("&", " and ")
    t = re.sub(r"(\d+)\s*x\b", r" \1 ", t)        # "2x"
    t = re.sub(r"\bx\s*(\d+)\b", r" \1 ", t)      # "x2"
    t = re.sub(r"[-_/]", " ", t)
    t = re.sub(r"[^a-z0-9\s,]", " ", t)
    t = t.replace(",", " , ")
    return re.sub(r"\s+", " ", t).strip()


def words_to_digits(t: str) -> str:
    t = re.sub(r"\b(?:a\s+)?couple\s+(?:of\s+)?", " 2 ", t)
    t = re.sub(r"\b(?:a\s+)?dozen\s+(?:of\s+)?", " 12 ", t)
    t = re.sub(
        r"\b(" + "|".join(NUMBER_WORDS) + r")\b",
        lambda m: f" {NUMBER_WORDS[m.group(1)]} ",
        t,
    )
    return re.sub(r"\s+", " ", t).strip()


def stem(tok: str) -> str:
    if tok == "mice":
        return "mouse"
    if len(tok) > 4 and tok.endswith("ies"):
        return tok[:-3] + "y"
    if len(tok) > 4 and re.search(r"(?:xes|ches|shes|sses)$", tok):
        return tok[:-2]
    if len(tok) > 3 and tok.endswith("s") and not tok.endswith("ss"):
        return tok[:-1]
    return tok


def name_tokens(text: str) -> List[str]:
    return [stem(w) for w in normalize(text).split() if w not in STOP and w != ","]


def _tok_match(q: str, n: str) -> bool:
    if q == n:
        return True
    if len(q) >= 4 and len(n) >= 4 and q[0] == n[0]:
        return SequenceMatcher(None, q, n).ratio() >= 0.8
    return False


# ---------------------------------------------------------------- matching

def rank_matches(term: str, items: List[Dict[str, Any]]) -> List[Tuple[float, Dict[str, Any]]]:
    """Rank items (dicts with a 'name') against free text; best first."""
    q = name_tokens(term)
    if not q:
        return []
    ranked = []
    for it in items:
        n = name_tokens(it.get("name", ""))
        if not n:
            continue
        matched_q = sum(1 for w in q if any(_tok_match(w, x) for x in n))
        matched_n = sum(1 for x in n if any(_tok_match(w, x) for w in q))
        frac_q = matched_q / len(q)
        cov_n = matched_n / len(n)
        if frac_q == 1:
            score = 80 + 20 * cov_n
        elif len(q) >= 2 and frac_q >= 0.5:
            score = 40 * frac_q + 20 * cov_n          # partial: stays below 60
        else:
            continue
        ranked.append((score, it))
    ranked.sort(key=lambda x: x[0], reverse=True)
    if ranked and ranked[0][0] >= 80:                  # drop partials if a full match exists
        ranked = [r for r in ranked if r[0] >= 80]
    return ranked


def resolve(term: str, items: List[Dict[str, Any]]) -> Tuple[str, List[Dict[str, Any]]]:
    """Return (status, candidates); status is one of:
    none    - nothing plausible
    one     - a single confident match
    many    - several equally good matches (ask which)
    partial - only some words matched (ask "did you mean ...?")
    """
    ranked = rank_matches(term, items)
    if not ranked:
        return "none", []
    top = ranked[0][0]
    if top < 80:
        return "partial", [it for _, it in ranked[:3]]
    close = [it for s, it in ranked if top - s < 5]
    return ("one" if len(close) == 1 else "many"), close

def suggest(term: str, items: List[Dict[str, Any]], limit: int = 4) -> List[Dict[str, Any]]:
    """Items sharing at least one (fuzzy) word with the term - for 'did you mean'."""
    q = name_tokens(term)
    out = []
    for it in items:
        n = name_tokens(it.get("name", ""))
        if any(_tok_match(w, x) for w in q for x in n):
            out.append(it)
    return out[:limit]


# ---------------------------------------------------------------- item parsing

def parse_items(text: str) -> List[ItemRequest]:
    """Split 'add 2 mouse pads and a usb hub' into item requests."""
    t = words_to_digits(normalize(text))
    reqs: List[ItemRequest] = []
    for seg in re.split(r"\s*(?:,|\band\b|\bplus\b|\bas well as\b)\s*", t):
        qty, all_flag, ref, kept = None, False, False, []
        for w in seg.split():
            if w.isdigit():
                if qty is None:
                    qty = int(w)
            elif w in ALL_WORDS:
                all_flag = True
            elif w in REF_WORDS:
                ref = True
            elif w in STOP:
                continue
            else:
                kept.append(w)
        if kept or ref or all_flag:
            reqs.append(ItemRequest(" ".join(kept), qty, all_flag, ref and not kept))
        elif qty is not None and reqs and reqs[-1].qty is None:
            reqs[-1].qty = qty                           # "headphones and keyboard, 2"
    return reqs


# ---------------------------------------------------------------- intent parsing

def parse_cart_intent(text: str) -> Optional[CartIntent]:
    t = normalize(text)
    if not t:
        return None

    has_cart_ref = bool(_CART_BARE.search(t))
    t2 = _CART_BARE.sub(" ", _CART_PREP.sub(" ", t))
    t2 = re.sub(r"\s+", " ", t2).strip()
    t2n = words_to_digits(t2)

    # "how do I add things to my cart?" -> help, not an action
    if _HOW_TO.match(t) and re.search(r"\b(add|remove|delete|buy|cart|basket)\b", t):
        return CartIntent("help")

    # clear the whole cart
    toks = t2.split()
    clear_verb = bool(set(toks) & CLEAR_VERBS)
    all_word = bool(set(toks) & ALL_WORDS)
    remove_word = bool(set(toks) & REMOVE_WORDS)
    leftover = [w for w in toks
                if w not in CLEAR_VERBS | REMOVE_WORDS | ALL_WORDS | STOP | {"items", "products", "things", ","}]
    if not leftover and ((clear_verb and (has_cart_ref or all_word)) or (all_word and remove_word)):
        return CartIntent("clear")

    if _QUESTION_START.match(t) and not _HOW_TO.match(t):
        return None

    # change quantity: "change headphones to 3", "make it 4"
    m = _SET_QTY.match(t2n)
    if m:
        term_req = parse_items(m.group("term"))
        if term_req:
            term_req[0].qty = int(m.group("qty"))
            return CartIntent("set", term_req[:1])
        return None

    # add / remove: strong verbs win anywhere in the sentence, weak only if no strong verb
    strong = True
    vm = _STRONG_VERBS.search(t2n)
    if not vm:
        strong = False
        vm = _WEAK_VERBS.search(t2n)
        if not vm:
            return None
        if re.search(r"\b(under|below|less than|cheaper|cheap|budget|affordable|price|cost)\b", t2n):
            return None
    action = "remove" if vm.group("remove") else "add"
    if not strong:
        strong = has_cart_ref                              # weak verbs ("get", "drop") need a cart mention

    after = t2n[vm.end():]
    before = t2n[:vm.start()]
    items = parse_items(after) or parse_items(before)
    if not items:
        # e.g. "add 2 to cart" / "add to cart" -> ask which product
        q = re.search(r"\b(\d+)\b", after)
        items = [ItemRequest("", int(q.group(1)) if q else None)]
    return CartIntent(action, items, strong)


# ---------------------------------------------------------------- replies to prompts

def is_cancel(text: str) -> bool:
    return bool(_CANCEL.match(normalize(text)))


def parse_choice(text: str, options: List[Dict[str, Any]]) -> Optional[int]:
    """Map a reply like '2', 'the second one', 'gaming mouse' to an option index."""
    toks = [w for w in normalize(text).split() if w != ","]
    filler = {"the", "option", "number", "no", "choice", "item", "please", "i", "want",
              "take", "pick", "choose", "select", "go", "with", "ill", "id", "like",
              "its", "it", "is", "this", "that", "pls"}
    if len(toks) > 1:
        toks = [w for w in toks if w != "one"]
    rest = [w for w in toks if w not in filler]
    if len(rest) == 1:
        w = rest[0]
        idx = None
        if w.isdigit():
            idx = int(w)
        elif w in ORDINALS:
            idx = ORDINALS[w]
        elif w in NUMBER_WORDS:
            idx = NUMBER_WORDS[w]
        elif w == "last":
            return len(options) - 1
        if idx is not None:
            return idx - 1 if 1 <= idx <= len(options) else None
    status, cands = resolve(" ".join(rest), options)
    if status == "one":
        return options.index(cands[0])
    return None
