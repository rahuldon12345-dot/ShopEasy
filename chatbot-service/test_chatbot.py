"""
Offline tests for the cart chat flow. Run:  python -m unittest test_chatbot -v
(uses an in-memory fake of the ShopEasy backend; no network needed)
"""
import unittest

from chatbot import ShoppingAssistant

PRODUCTS = [
    (1, "Wireless Headphones", 50), (2, "USB-C Cable", 100), (3, "Phone Case", 75),
    (4, "Screen Protector", 150), (5, "Portable Charger", 60), (6, "Laptop Stand", 45),
    (7, "Mechanical Keyboard", 30), (8, "Gaming Mouse", 40), (9, "Monitor Light", 55),
    (10, "Webcam HD", 35), (11, "USB Hub", 80), (12, "Cooling Pad", 50),
    (15, "HDMI Cable", 120), (16, "Mouse Pad", 90), (19, "Bluetooth Speaker", 45),
    (21, "Noise Cancelling Earbuds", 60), (23, "Wireless Charger", 70),
    (29, "VR Headset", 15), (44, "Webcam Cover", 200), (99, "Sold Out Thing", 0),
]


class FakeBackend:
    def __init__(self):
        self.products = [
            {"id": i, "name": n, "price": 10.0, "stock": s, "emoji": "", "category": "Electronics"}
            for i, n, s in PRODUCTS
        ]
        self.cart = {}  # cart_id -> {product_id, quantity}
        self.next_id = 1

    def request(self, method, path, **kw):
        body = kw.get("json") or {}
        if method == "GET" and path == "/products":
            return 200, self.products
        if method == "GET" and path == "/cart":
            items = []
            for cid, c in self.cart.items():
                p = next(p for p in self.products if p["id"] == c["product_id"])
                items.append({"cart_id": cid, "quantity": c["quantity"], "product_id": p["id"],
                              "name": p["name"], "price": p["price"], "emoji": "", "stock": p["stock"]})
            return 200, {"items": items, "total": "0"}
        if method == "POST" and path == "/cart":
            pid, q = body["product_id"], body["quantity"]
            p = next(p for p in self.products if p["id"] == pid)
            ex = next((c for c in self.cart.values() if c["product_id"] == pid), None)
            if p["stock"] < q + (ex["quantity"] if ex else 0):
                return 400, {"error": "Insufficient stock"}
            if ex:
                ex["quantity"] += q
            else:
                self.cart[self.next_id] = {"product_id": pid, "quantity": q}
                self.next_id += 1
            return 200, {}
        if method == "PUT" and path.startswith("/cart/"):
            self.cart[int(path.split("/")[-1])]["quantity"] = body["quantity"]
            return 200, {}
        if method == "DELETE" and path.startswith("/cart/"):
            self.cart.pop(int(path.split("/")[-1]), None)
            return 200, {}
        if method == "POST" and path == "/cart/checkout/process":
            self.cart.clear()
            return 200, {}
        return 404, {}

    def qty(self, name):
        pid = next(p["id"] for p in self.products if p["name"] == name)
        return sum(c["quantity"] for c in self.cart.values() if c["product_id"] == pid)


class CartChatTests(unittest.TestCase):
    def setUp(self):
        self.be = FakeBackend()
        self.bot = ShoppingAssistant()
        self.bot._request = lambda m, p, **kw: self.be.request(m, p, **kw)
        self.bot._ask_llama = lambda msg: "LLM"

    def say(self, text):
        return self.bot.chat(text, "s1")["response"]

    # ---- add
    def test_add_variants(self):
        cases = {
            "add gaming mouse to cart": ("Gaming Mouse", 1),
            "Add 2 gaming mouse to my cart": ("Gaming Mouse", 2),
            "please add two Gaming Mice to the cart": ("Gaming Mouse", 2),
            "put 3 usb hub in my basket": ("USB Hub", 3),
            "add usb hub x4": ("USB Hub", 4),
            "can you add a webcam hd to my cart please?": ("Webcam HD", 1),
            "i'd like to add 2 phone cases to cart": ("Phone Case", 2),
            "buy 5 hdmi cables": ("HDMI Cable", 5),
            "add wireles headphones to cart": ("Wireless Headphones", 1),   # typo
            "gaming mouse add to cart": ("Gaming Mouse", 1),
            "add 2 earbuds to cart": ("Noise Cancelling Earbuds", 2),
            "add mechanical keyboard": ("Mechanical Keyboard", 1),          # no 'cart'
        }
        for text, (name, qty) in cases.items():
            self.setUp()
            reply = self.say(text)
            self.assertEqual(self.be.qty(name), qty, f"{text!r} -> {reply}")

    def test_add_multiple_items(self):
        self.say("add 2 usb hub and a gaming mouse and 3 hdmi cables to my cart")
        self.assertEqual(self.be.qty("USB Hub"), 2)
        self.assertEqual(self.be.qty("Gaming Mouse"), 1)
        self.assertEqual(self.be.qty("HDMI Cable"), 3)

    def test_add_accumulates_and_stock_limit(self):
        self.say("add 20 vr headset to cart")
        self.assertEqual(self.be.qty("VR Headset"), 0)
        self.say("add 10 vr headset to cart")
        self.say("add 10 vr headset to cart")
        self.assertEqual(self.be.qty("VR Headset"), 10)
        self.assertIn("up to 5 more", self.say("add 10 vr headset to cart"))

    def test_out_of_stock_and_unknown(self):
        self.assertIn("out of stock", self.say("add sold out thing to cart"))
        self.assertIn("couldn't find", self.say("add banana to cart"))
        self.assertEqual(self.be.cart, {})

    def test_ambiguous_then_choose(self):
        reply = self.say("add webcam to cart")
        self.assertIn("1.", reply)
        self.assertEqual(self.be.cart, {})
        self.say("2")
        self.assertEqual(self.be.qty("Webcam Cover"), 1)

    def test_ambiguous_choose_by_name_and_cancel(self):
        self.say("add 2 wireless to cart")
        self.say("the charger")
        self.assertEqual(self.be.qty("Wireless Charger"), 2)
        self.say("add webcam to cart")
        self.assertIn("cancelled", self.say("cancel"))
        self.assertEqual(self.be.qty("Webcam HD"), 0)

    def test_missing_product_asks_follow_up(self):
        self.assertIn("Which product", self.say("add to cart"))
        self.say("usb hub")
        self.assertEqual(self.be.qty("USB Hub"), 1)

    def test_weak_intent_confirms(self):
        reply = self.say("i want a gaming mouse")
        self.assertIn("yes / no", reply)
        self.assertEqual(self.be.cart, {})
        self.say("yes")
        self.assertEqual(self.be.qty("Gaming Mouse"), 1)

    # ---- remove
    def test_remove_variants(self):
        for text, left in {
            "remove usb hub from cart": 0,
            "remove 2 usb hub from my cart": 3,
            "delete usb hub from the cart": 0,
            "take out 1 usb hubs": 4,
            "get rid of the usb hub": 0,
            "remove all usb hubs from my cart": 0,
        }.items():
            self.setUp()
            self.say("add 5 usb hub to cart")
            self.say(text)
            self.assertEqual(self.be.qty("USB Hub"), left, text)

    def test_remove_more_than_have_removes_all(self):
        self.say("add 2 usb hub to cart")
        self.say("remove 5 usb hub from cart")
        self.assertEqual(self.be.qty("USB Hub"), 0)

    def test_remove_not_in_cart(self):
        self.say("add usb hub to cart")
        reply = self.say("remove gaming mouse from cart")
        self.assertIn("isn't in your cart", reply)
        self.assertEqual(self.be.qty("USB Hub"), 1)

    def test_remove_ambiguous_within_cart(self):
        self.say("add webcam hd to cart")
        self.say("add webcam cover to cart")
        reply = self.say("remove webcam from cart")
        self.assertIn("more than one", reply)
        self.say("webcam cover")
        self.assertEqual(self.be.qty("Webcam Cover"), 0)
        self.assertEqual(self.be.qty("Webcam HD"), 1)

    def test_remove_does_not_hit_wrong_item(self):
        self.say("add webcam hd to cart")
        self.say("remove webcam cover from cart")
        self.assertEqual(self.be.qty("Webcam HD"), 1)

    def test_remove_multiple(self):
        self.say("add usb hub to cart")
        self.say("add gaming mouse to cart")
        self.say("add hdmi cable to cart")
        self.say("remove usb hub and gaming mouse from cart")
        self.assertEqual(self.be.qty("USB Hub") + self.be.qty("Gaming Mouse"), 0)
        self.assertEqual(self.be.qty("HDMI Cable"), 1)

    # ---- clear / set / pronouns
    def test_clear_variants(self):
        for text in ["empty my cart", "clear the cart", "remove everything from my cart",
                     "remove all items from cart", "delete everything in my basket", "clear cart please"]:
            self.setUp()
            self.say("add usb hub to cart")
            self.say(text)
            self.assertEqual(self.be.cart, {}, text)

    def test_set_quantity(self):
        self.say("add usb hub to cart")
        self.say("change usb hub to 4")
        self.assertEqual(self.be.qty("USB Hub"), 4)
        self.say("set quantity of usb hub to 2")
        self.assertEqual(self.be.qty("USB Hub"), 2)
        self.say("update usb hub to 0")
        self.assertEqual(self.be.qty("USB Hub"), 0)

    def test_pronoun_follow_up(self):
        self.say("add 3 gaming mouse to cart")
        self.say("remove 1 of them from cart")
        self.assertEqual(self.be.qty("Gaming Mouse"), 2)
        self.say("remove it")
        self.assertEqual(self.be.qty("Gaming Mouse"), 0)

    # ---- no regressions on non-cart messages
    def test_non_cart_messages(self):
        self.assertIn("Your cart is currently empty", self.say("show my cart"))
        self.assertIn("Results for", self.say("show me keyboards"))
        self.assertIn("costs", self.say("how much is the webcam hd"))
        self.assertIn("Products under", self.say("products under $15"))
        self.assertIn("Here's what I can help", self.say("how do I add things to my cart?"))
        self.assertEqual(self.say("what is the meaning of life"), "LLM")
        self.assertEqual(self.be.cart, {})

    def test_cart_updated_flag(self):
        self.assertTrue(self.bot.chat("add usb hub to cart", "s1")["cart_updated"])
        self.assertFalse(self.bot.chat("show my cart", "s1")["cart_updated"])

    def test_backend_down(self):
        self.bot._request = lambda *a, **k: (None, {})
        self.assertIn("can't reach", self.say("add usb hub to cart"))
        self.assertIn("can't reach", self.say("remove usb hub from cart"))
        self.assertIn("can't reach", self.say("show my cart"))

    def test_sessions_are_isolated(self):
        self.bot.chat("add webcam to cart", "a")
        self.assertEqual(self.bot.chat("hello", "b")["response"][:1], "👋")
        self.bot.chat("2", "a")
        self.assertEqual(self.be.qty("Webcam Cover"), 1)


if __name__ == "__main__":
    unittest.main()
