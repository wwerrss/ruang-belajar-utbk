#!/usr/bin/env python3
"""Builder folder produksi ./dist bersih untuk Cloudflare Workers Static Assets.

Hanya menyalin aset runtime (tanpa workers/, db/, scripts/, tests/, docs/, *.bat,
atau file mentah static/data/questions/*.json).
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"

HEADERS_TXT = """/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Content-Security-Policy: default-src 'self'; script-src 'self' https://static.cloudflareinsights.com/beacon.min.js; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(), microphone=(), camera=()

/static/assets/*
  Cache-Control: public, max-age=604800, immutable

/static/img/*
  Cache-Control: public, max-age=604800, immutable

/static/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/sw.js
  Cache-Control: no-cache
"""

ROBOTS_TXT = """User-agent: *
Allow: /
"""


def build_dist() -> None:
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir(parents=True, exist_ok=True)

    for rel in ["index.html", "manifest.webmanifest", "sw.js"]:
        shutil.copy2(ROOT / rel, DIST / rel)

    for sub in ["css", "fonts", "img", "js"]:
        src_sub = ROOT / "static" / sub
        if src_sub.exists():
            shutil.copytree(src_sub, DIST / "static" / sub)

    # Copy built JSON bundles & offline packs (skip raw per-question source files!)
    data_dst = DIST / "static" / "data"
    data_dst.mkdir(parents=True, exist_ok=True)
    for jf in (ROOT / "static" / "data").glob("*.json"):
        shutil.copy2(jf, data_dst / jf.name)
    packs_src = ROOT / "static" / "data" / "packs"
    if packs_src.exists():
        shutil.copytree(packs_src, data_dst / "packs")
    drills_src = ROOT / "static" / "data" / "drills"
    if drills_src.exists():
        shutil.copytree(drills_src, data_dst / "drills")

    # Copy ONLY images actually referenced by question-index.json
    q_idx_path = ROOT / "static" / "data" / "question-index.json"
    referenced: set[str] = set()
    if q_idx_path.exists():
        data = json.loads(q_idx_path.read_text(encoding="utf-8"))
        for q in data.get("questions", []):
            stim = q.get("stimulus") or {}
            if stim.get("image"):
                referenced.add(str(stim["image"]).lstrip("./").replace("\\", "/"))
            for im in (stim.get("images") or []):
                src = im.get("src") if isinstance(im, dict) else im
                if src:
                    referenced.add(str(src).lstrip("./").replace("\\", "/"))

    copied_imgs = 0
    for rel in sorted(referenced):
        src = ROOT / rel
        if src.exists() and src.is_file():
            dst = DIST / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
            copied_imgs += 1

    (DIST / "_headers").write_text(HEADERS_TXT, encoding="utf-8")
    (DIST / "robots.txt").write_text(ROBOTS_TXT, encoding="utf-8")

    total_files = sum(1 for p in DIST.rglob("*") if p.is_file())
    total_bytes = sum(p.stat().st_size for p in DIST.rglob("*") if p.is_file())
    print(f"dist/ siap: {total_files} file ({total_bytes / 1024:.1f} KB, {copied_imgs} gambar soal aktif).")


if __name__ == "__main__":
    build_dist()
