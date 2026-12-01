import os
import sys
import time
import subprocess
import urllib.request
import json

EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

# 1. Start backend server
server_proc = subprocess.Popen(["node", "server/index.js"], cwd=os.path.dirname(HERE), stdout=subprocess.PIPE, stderr=subprocess.PIPE)

try:
    print("Waiting for server to be ready on port 5000...")
    for _ in range(30):
        try:
            with urllib.request.urlopen("http://localhost:5000/api/health", timeout=1) as res:
                if res.status == 200:
                    print("Server is healthy!")
                    break
        except Exception:
            time.sleep(0.5)
    else:
        print("Server failed to start")
        sys.exit(1)

    # 2. Add an item to cart for cart screenshot
    try:
        req = urllib.request.Request(
            "http://localhost:5000/api/cart",
            data=json.dumps({"book_id": 14, "quantity": 2}).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        urllib.request.urlopen(req)
        print("Added book 14 to cart")
    except Exception as e:
        print("Failed to add to cart:", e)

    # 3. Take screenshots with Edge headless
    shots = [
        ("http://localhost:5000/", os.path.join(OUT, "ui_catalog.png")),
        ("http://localhost:5000/?chat=1", os.path.join(OUT, "ui_chatbot.png")),
        ("http://localhost:5000/product/14", os.path.join(OUT, "ui_product.png")),
        ("http://localhost:5000/cart", os.path.join(OUT, "ui_cart.png")),
    ]

    for url, out_path in shots:
        print(f"Capturing {url} -> {out_path}...")
        cmd = [
            EDGE,
            "--headless",
            "--disable-gpu",
            "--hide-scrollbars",
            "--window-size=1280,800",
            "--virtual-time-budget=4000",
            f"--screenshot={out_path}",
            url
        ]
        subprocess.run(cmd, check=True)
        print("Captured successfully.")

finally:
    server_proc.terminate()
    server_proc.wait()
    print("Server stopped.")
