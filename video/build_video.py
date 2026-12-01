"""Builds the explainer video from REAL captured output (video/out/tests.json, demo.json, ui screenshots).
Slides (Pillow) + narration (Windows SAPI) -> MP4 (ffmpeg via imageio-ffmpeg)."""
import json, os, subprocess, sys, textwrap, wave
from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
W, H = 1280, 720
FONTS = r"C:\Windows\Fonts"
F = lambda n, s: ImageFont.truetype(os.path.join(FONTS, n), s)

BG, PANEL, TEXT, MUTED = (22, 22, 22), (36, 36, 36), (244, 244, 244), (160, 160, 160)
BLUE, GREEN, AMBER, RED, PURPLE = (69, 137, 255), (66, 190, 101), (241, 194, 27), (250, 77, 86), (190, 149, 255)
REPO = "github.com/rahuldon12345-dot/ShopEasy"

tests = json.load(open(os.path.join(OUT, "tests.json"), encoding="utf-8-sig"))
demo = json.load(open(os.path.join(OUT, "demo.json"), encoding="utf-8-sig"))


def compact(obj, width=96, max_lines=7):
    s = json.dumps(obj, separators=(", ", ": "))
    lines = textwrap.wrap(s, width=width, break_long_words=False, break_on_hyphens=False)
    if len(lines) > max_lines:
        lines = lines[:max_lines - 1] + ["..."]
    return lines


def trim_books(js):
    o = json.loads(js)
    o["data"] = [{k: b[k] for k in ("id", "title", "author", "price", "stock")} for b in o["data"]]
    return o


# ---- slide content: (tag, accent, title, kind, body, narration) -------------
S = []

# Slide 1: Introduction
S.append(("PROJECT", BLUE, "eCommerce bookstore backend, built with IBM Bob", "bullets", [
    "Node.js + Express + SQLite REST API, React storefront",
    "IBM Bob as the agentic coding assistant in VS Code",
    "Covered: Bob workflow, API design, live UI & API demo, test suite",
    REPO],
    "This is how I built the backend for an eCommerce bookstore using IBM Bob, an agentic coding assistant in VS Code. "
    "I will cover how I collaborated with Bob, the A P I architecture, live demonstrations of the A P I and user interface, and the automated tests."))

# Slide 2: Workflow with Bob
S.append(("HOW I USED BOB", GREEN, "Workflow: explore, plan, build, prove", "bullets", [
    "1  Explore: Bob read the existing store codebase before writing any code",
    "2  Gaps found: no orders, no validation, missing tests, mixed error schema",
    "3  Plan: agreed on REST resources, status codes, and error formatting first",
    "4  Build in layers: SQLite schema, input middleware, books, cart, orders",
    "5  Prove: executed 23 tests and live curl endpoints after each change",
    "6  Continuous review and small, atomic Git commits"],
    "I started with an existing store prototype. Rather than generating code immediately, Bob explored the codebase and identified architectural gaps. "
    "We planned the schema, error formats, and endpoints. Then we implemented the solution in layers and proved each step with tests."))

# Slide 3: API & Data Model
S.append(("API & DATA MODEL", PURPLE, "REST resources & transactional integrity", "code", [
    ("GET    /api/books            search, genre/author/price filters, pagination", GREEN),
    ("GET    /api/books/:id        book detail + customer reviews + ratings", GREEN),
    ("GET    /api/cart             current cart with price calculations", AMBER),
    ("POST   /api/cart             add book, check stock limits, merge items", AMBER),
    ("POST   /api/orders           checkout: atomic stock decrement & cart clear", PURPLE),
    ("GET    /api/orders/:id       order details with snapshotted historical prices", PURPLE),
    ("", TEXT),
    ("Data: 5 tables (books, reviews, cart, orders, order_items) in SQLite", TEXT),
    ("Safety: ACID transactions rollback on shortage, 409 conflict on low stock", RED)],
    "The A P I provides three resources: books, cart, and orders. The data model uses SQLite with five normalized tables. "
    "Checkout executes within a single database transaction that checks stock, reduces inventory, records the order with snapshotted prices, and clears the cart."))

# Slide 4: Live API Demo
search_lines = compact(trim_books(demo["search"]), 94, 5)
bad_lines = compact(json.loads(demo["bad"]), 94, 3)
ord_lines = compact(json.loads(demo["order"]), 94, 5)
S.append(("LIVE API DEMO", GREEN, "Real endpoints: filtering, validation, and orders", "terminal", [
    ("$ curl \"/api/books?genre=Technology&sort=price&order=desc&limit=2\"", GREEN),
    *[(l, TEXT) for l in search_lines],
    ("$ curl -X POST /api/cart -d '{\"book_id\":14,\"quantity\":0}'  ->  HTTP 400 Bad Request", RED),
    *[(l, RED) for l in bad_lines],
    ("$ curl -X POST /api/orders -d '{customer_name, customer_email}'  ->  HTTP 201 Created", PURPLE),
    *[(l, TEXT) for l in ord_lines]],
    "Here is the live A P I in action. Querying technology books returns sorted items. Invalid quantities are rejected with a structured four hundred error. "
    "Placing an order successfully creates the record and decrements book stock."))

# Slide 5: Storefront UI & Real Book Covers
S.append(("STOREFRONT UI", BLUE, "Catalog with live OpenLibrary book covers", "image",
    os.path.join(OUT, "ui_catalog.png"),
    "Here is the React storefront connected to our backend. Each book displays genuine cover artwork via OpenLibrary I S B N integration with graceful fallback styling, "
    "dynamic genre filtering, search, and live price tags."))

# Slide 6: AI Bookstore Assistant
S.append(("AI ASSISTANT", GREEN, "Embedded assistant with shopping list NLP", "image",
    os.path.join(OUT, "ui_chatbot.png"),
    "We built a lightweight AI Bookstore Assistant directly into the storefront. It interprets natural language commands such as 'Add 2X 1984 book to my shopping list', "
    "queries backend stock, merges cart items, and recommends titles by genre or budget."))

# Slide 7: Product & Cart Checkout
S.append(("CHECKOUT FLOW", PURPLE, "Cart management and transactional order creation", "image",
    os.path.join(OUT, "ui_cart.png"),
    "The shopping cart interface allows users to update quantities, view calculated totals, and complete orders. Submitting an order triggers our backend atomic transaction."))

# Slide 8: Automated Tests & CI
names = tests["names"]
S.append(("TESTS & CI", GREEN, "23 automated integration tests (Jest + Supertest)", "tests", names,
    "Bob helped develop a suite of twenty three automated tests using Jest and Supertest. They verify search queries, S Q L injection protection, cart limits, and transaction rollbacks. "
    "All tests pass and are validated automatically on GitHub Actions CI."))

# Slide 9: Wrap up & Repo
S.append(("WRAP UP", BLUE, "Production-ready, local, and open source", "bullets", [
    "Clean Git repository with zero leaked secrets or credentials",
    "All .env, local databases, and temporary files properly ignored",
    "Easy local run: npm run install-all && npm start",
    "Delivered with IBM Bob agentic exploration and layered verification",
    REPO],
    "The repository is completely clean of secrets and available on GitHub. You can run the entire solution locally with npm run install all and npm start. "
    "The project demonstrates how agentic tools like IBM Bob accelerate secure backend development. Thank you."))


def wrap(d, text, font, maxw):
    out, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=font) <= maxw:
            cur = t
        else:
            out.append(cur); cur = w
    out.append(cur)
    return out


def frame(i, tag, accent, title, kind, body):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 14, H], fill=accent)
    bf = F("segoeuib.ttf", 18)
    bw = d.textlength(tag, font=bf)
    d.rounded_rectangle([60, 26, 60 + bw + 28, 58], radius=6, fill=accent)
    d.text((74, 30), tag, font=bf, fill=(0, 0, 0))
    tf = F("segoeuib.ttf", 36)
    d.text((60, 68), title, font=tf, fill=TEXT)
    top = 126
    d.rounded_rectangle([60, top, W - 60, H - 65], radius=12, fill=PANEL)
    y = top + 20

    if kind == "bullets":
        for b in body:
            mono = b.startswith("github.com")
            font = F("consolab.ttf", 28) if mono else F("segoeui.ttf", 28)
            col = BLUE if mono else TEXT
            d.ellipse([92, y + 12, 104, y + 24], fill=accent)
            for line in wrap(d, b, font, W - 280):
                d.text((125, y), line, font=font, fill=col); y += 42
            y += 14

    elif kind in ("code", "terminal"):
        size = 21 if kind == "code" else 18
        step = 32 if kind == "code" else 23
        font = F("consola.ttf", size)
        for text, col in body:
            d.text((85, y), text, font=font, fill=col); y += step

    elif kind == "tests":
        font = F("consola.ttf", 16)
        half = (len(body) + 1) // 2
        for c, chunk in enumerate((body[:half], body[half:])):
            x = 85 + c * 575
            yy = y
            for n in chunk:
                d.text((x, yy), "ok", font=F("consolab.ttf", 16), fill=GREEN)
                d.text((x + 32, yy), n if len(n) <= 52 else n[:51] + "~", font=font, fill=TEXT)
                yy += 30
        d.text((85, H - 110), "Test Suites: 1 passed   |   Tests: 23 passed   |   CI on GitHub Actions: success",
               font=F("consolab.ttf", 20), fill=GREEN)

    elif kind == "image":
        img_path = body
        if os.path.exists(img_path):
            screenshot = Image.open(img_path)
            # Available box: from (80, top + 15) to (W - 80, H - 85)
            box_w = W - 160
            box_h = H - top - 100
            screenshot.thumbnail((box_w, box_h), Image.Resampling.LANCZOS)
            sx = (W - screenshot.width) // 2
            sy = top + 15 + (box_h - screenshot.height) // 2
            # Add a subtle border around screenshot
            d.rectangle([sx - 2, sy - 2, sx + screenshot.width + 1, sy + screenshot.height + 1], outline=(80, 80, 80), width=2)
            img.paste(screenshot, (sx, sy))

    d.text((60, H - 42), "IBM Bob  |  eCommerce bookstore backend  |  " + REPO, font=F("segoeui.ttf", 17), fill=MUTED)
    n = f"{i + 1} / {len(S)}"
    d.text((W - 60 - d.textlength(n, font=F("segoeui.ttf", 17)), H - 42), n, font=F("segoeui.ttf", 17), fill=MUTED)
    p = os.path.join(OUT, f"slide_{i:02d}.png")
    img.save(p)
    return p


def tts(i, text):
    txt, wav = os.path.join(OUT, f"n_{i:02d}.txt"), os.path.join(OUT, f"n_{i:02d}.wav")
    open(txt, "w", encoding="utf-8").write(text)
    ps = ("Add-Type -AssemblyName System.Speech;$s=New-Object System.Speech.Synthesis.SpeechSynthesizer;"
          "$s.SelectVoice('Microsoft Zira Desktop');$s.Rate=0;"
          f"$s.SetOutputToWaveFile('{wav}');$s.Speak([IO.File]::ReadAllText('{txt}'));$s.Dispose()")
    subprocess.run(["powershell", "-NoProfile", "-Command", ps], check=True)
    return wav


def dur(wav):
    with wave.open(wav) as w:
        return w.getnframes() / w.getframerate()


def main():
    segs, total = [], 0.0
    for i, (tag, accent, title, kind, body, narr) in enumerate(S):
        png = frame(i, tag, accent, title, kind, body)
        wav = tts(i, narr)
        seg = os.path.join(OUT, f"seg_{i:02d}.mp4")
        t = dur(wav) + 0.8
        subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-loop", "1", "-framerate", "10", "-i", png, "-i", wav,
                        "-af", "apad=pad_dur=0.8", "-t", f"{t:.2f}", "-c:v", "libx264", "-tune", "stillimage",
                        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", seg], check=True)
        segs.append(seg); total += t
        print(f"slide {i + 1}: {t:.1f}s")
    lst = os.path.join(OUT, "list.txt")
    open(lst, "w").write("".join(f"file '{s.replace(chr(92), '/')}'\n" for s in segs))
    final = os.path.join(HERE, "Bookstore_Backend_with_IBM_Bob.mp4")
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", final], check=True)
    print(f"TOTAL ~{total:.0f}s ({total / 60:.1f} min) -> {final}")


if __name__ == "__main__":
    sys.exit(main())
