#!/usr/bin/env python3
"""Serve the Christmas tree page, and keep images.js in step with images/.

    python3 serve.py                 open http://localhost:8000
    python3 serve.py --port 9000     use another port
    python3 serve.py --by-date       order photos oldest file first, not by name
    python3 serve.py --build         only write images.js

To put the page online, use build-private.mjs and upload docs/, not this folder:
this one has the original photos in it.

A web page cannot list a folder by itself, so this writes the list for it.
"""
import argparse
import functools
import http.server
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
IMAGES = ROOT / "images"
CONFIG = ROOT / "config.js"
TYPES = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".svg", ".bmp"}


def natural(path):
    """Sort like a file manager: ignore case, and put 2.jpg before 10.jpg."""
    parts = re.split(r"([0-9]+)", path.name.casefold())
    return [int(p) if i % 2 else p for i, p in enumerate(parts)], path.name


def build(by_date=False, report=False):
    """Write the list of photos to images.js, and create config.js if it is missing."""
    IMAGES.mkdir(exist_ok=True)
    if not CONFIG.exists():
        shutil.copyfile(ROOT / "config.example.js", CONFIG)
        print("Created config.js. Edit it to set your own message.")
    files = [p for p in IMAGES.iterdir() if p.is_file() and not p.name.startswith(".")]
    photos = sorted((p for p in files if p.suffix.lower() in TYPES), key=natural)
    if by_date:
        photos.sort(key=lambda p: p.stat().st_mtime)
    text = (
        "// Written by serve.py. Do not edit: your changes would be overwritten.\n"
        f"window.TREE_IMAGES = {json.dumps([p.name for p in photos], indent=2)};\n"
    )
    out = ROOT / "images.js"
    if not out.exists() or out.read_text(encoding="utf-8") != text:
        out.write_text(text, encoding="utf-8")
    if report:
        print(f"{len(photos)} photo(s) found in images/")
        for p in files:
            if p.suffix.lower() not in TYPES:
                print(f"  skipped {p.name}: browsers can't show this type, convert it to JPG")


class Handler(http.server.SimpleHTTPRequestHandler):
    """Serve files, updating images.js first so new photos appear on refresh."""

    by_date = False

    def do_GET(self):
        if self.path.split("?")[0] == "/images.js":
            build(self.by_date)
        super().do_GET()

    def end_headers(self):
        # Always check for changes, so that edits show up on refresh.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args):
        pass  # keep the terminal quiet


def main():
    ap = argparse.ArgumentParser(description="Serve the Christmas tree page.")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--by-date", action="store_true", help="order photos by file date")
    ap.add_argument("--build", action="store_true", help="write images.js and exit")
    args = ap.parse_args()

    build(args.by_date, report=True)
    if args.build:
        return
    Handler.by_date = args.by_date
    handler = functools.partial(Handler, directory=str(ROOT))
    # 127.0.0.1: only this computer can open the page.
    with http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Open http://localhost:{args.port}  (Ctrl+C to stop)")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print()


if __name__ == "__main__":
    main()
