#!/usr/bin/env python3
"""Builder indeks konten, bank soal, dan paket offline Ruang Belajar (stdlib-only).

Menghasilkan:
- static/data/question-index.json
- static/data/catalog-bundle.json
- static/data/packs/pack-*.json & manifest.json
- static/data/tryout-catalog.json
"""

from __future__ import annotations

import html
import json
import re
from datetime import datetime, timezone
from pathlib import Path

try:
    import tomllib
except ImportError:  # pragma: no cover
    tomllib = None

ROOT = Path(__file__).resolve().parent.parent

SYMBOL_MAP = [
    ("\\Rightarrow", "⇒"),
    ("\\rightarrow", "→"),
    ("\\leftrightarrow", "↔"),
    ("\\leftarrow", "←"),
    ("\\parallel", "∥"),
    ("\\perp", "⊥"),
    ("\\triangle", "△"),
    ("\\angle", "∠"),
    ("\\equiv", "≡"),
    ("\\sim", "∼"),
    ("\\neg", "¬"),
    ("\\land", "∧"),
    ("\\lor", "∨"),
    ("\\times", "×"),
    ("\\div", "÷"),
    ("\\cdot", "·"),
    ("\\pm", "±"),
    ("\\leq", "≤"),
    ("\\le", "≤"),
    ("\\geq", "≥"),
    ("\\ge", "≥"),
    ("\\neq", "≠"),
    ("\\approx", "≈"),
    ("\\infty", "∞"),
    ("\\circ", "°"),
    ("\\notin", "∉"),
    ("\\in", "∈"),
    ("\\subset", "⊂"),
    ("\\cup", "∪"),
    ("\\cap", "∩"),
    ("\\pi", "π"),
    ("\\theta", "θ"),
    ("\\alpha", "α"),
    ("\\beta", "β"),
    ("\\Delta", "Δ"),
    ("\\Sigma", "∑"),
    ("\\ldots", "…"),
]


def _extract_braced(text: str, start_idx: int) -> tuple[str, int] | None:
    if start_idx >= len(text) or text[start_idx] != "{":
        return None
    depth = 0
    for i in range(start_idx, len(text)):
        if text[i] == "{":
            depth += 1
        elif text[i] == "}":
            depth -= 1
            if depth == 0:
                return text[start_idx + 1 : i], i + 1
    return None


def _replace_cmd(text: str, cmd: str, fn) -> str:
    out = text
    for _ in range(30):
        if cmd not in out:
            break
        idx = out.index(cmd)
        cur = idx + len(cmd)
        while cur < len(out) and out[cur] == " ":
            cur += 1
        res = _extract_braced(out, cur)
        if not res:
            break
        inner, nxt = res
        out = out[:idx] + fn(inner) + out[nxt:]
    return out


def _replace_frac(text: str) -> str:
    out = text
    for _ in range(30):
        if "\\frac" not in out:
            break
        idx = out.index("\\frac")
        cur = idx + 5
        while cur < len(out) and out[cur] == " ":
            cur += 1
        num_res = _extract_braced(out, cur)
        if not num_res:
            break
        num, cur = num_res
        while cur < len(out) and out[cur] == " ":
            cur += 1
        den_res = _extract_braced(out, cur)
        if not den_res:
            break
        den, nxt = den_res
        frag = f'<span class="math-frac"><span class="math-num">{_render_math_escaped(num)}</span><span class="math-den">{_render_math_escaped(den)}</span></span>'
        out = out[:idx] + frag + out[nxt:]
    return out


def _render_math_escaped(escaped_tex: str) -> str:
    s = escaped_tex
    s = _replace_frac(s)
    s = _replace_cmd(s, "\\sqrt", lambda c: f'<span class="math-sqrt">√<span class="math-rad">{_render_math_escaped(c)}</span></span>')
    s = _replace_cmd(s, "\\bar", lambda c: f'<span class="math-bar">{_render_math_escaped(c)}</span>')
    s = _replace_cmd(s, "\\text", lambda c: f'<span class="math-text">{c}</span>')
    for cmd, sym in SYMBOL_MAP:
        s = s.replace(cmd, sym)
    s = re.sub(r"\^\{([^}]+)\}", r"<sup>\1</sup>", s)
    s = re.sub(r"\^([A-Za-z0-9°'′]+)", r"<sup>\1</sup>", s)
    s = re.sub(r"_\{([^}]+)\}", r"<sub>\1</sub>", s)
    s = re.sub(r"_([A-Za-z0-9]+)", r"<sub>\1</sub>", s)
    return s


def render_math_body(raw_tex: str) -> str:
    return _render_math_escaped(html.escape(raw_tex.strip(), quote=False))


def parse_front_matter(md_text: str) -> tuple[dict, str]:
    m = re.match(r"^\+\+\+\s*\n(.*?)\n\+\+\+\s*\n(.*)$", md_text, re.DOTALL)
    if not m:
        return {}, md_text
    raw_toml, body = m.group(1), m.group(2)
    if tomllib is not None:
        return tomllib.loads(raw_toml), body
    return {}, body


def inline_md(text: str) -> str:
    tokens: list[str] = []

    def sub_blk(m: re.Match) -> str:
        tok = f"@@MBLK_{len(tokens)}@@"
        tokens.append(f'<span class="math-block">{render_math_body(m.group(1))}</span>')
        return tok

    def sub_inl(m: re.Match) -> str:
        tok = f"@@MINL_{len(tokens)}@@"
        tokens.append(f'<span class="math-inline">{render_math_body(m.group(1))}</span>')
        return tok

    work = re.sub(r"\$\$(.+?)\$\$", sub_blk, text)
    work = re.sub(r"\$([^$\n]+?)\$", sub_inl, work)

    escaped = html.escape(work, quote=False)
    escaped = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", escaped)
    escaped = re.sub(r"\*(.+?)\*", r"<em>\1</em>", escaped)
    escaped = re.sub(r"`(.+?)`", r"<code>\1</code>", escaped)
    escaped = re.sub(r"@@M(?:BLK|INL)_(\d+)@@", lambda m: tokens[int(m.group(1))], escaped)
    return escaped


def markdown_to_html(md_body: str) -> str:
    lines = md_body.strip().splitlines()
    out: list[str] = []
    in_ul = False
    in_ol = False
    in_bq = False

    def close_lists() -> None:
        nonlocal in_ul, in_ol, in_bq
        if in_ul:
            out.append("</ul>")
            in_ul = False
        if in_ol:
            out.append("</ol>")
            in_ol = False
        if in_bq:
            out.append("</blockquote>")
            in_bq = False

    for raw in lines:
        line = raw.strip()
        if not line:
            close_lists()
            continue
        if line.startswith("## "):
            close_lists()
            out.append(f"<h2>{inline_md(line[3:])}</h2>")
        elif line.startswith("### "):
            close_lists()
            out.append(f"<h3>{inline_md(line[4:])}</h3>")
        elif line.startswith("> "):
            if in_ul:
                out.append("</ul>")
                in_ul = False
            if in_ol:
                out.append("</ol>")
                in_ol = False
            if not in_bq:
                out.append('<blockquote class="callout-misconception">')
                in_bq = True
            out.append(f"<p>{inline_md(line[2:])}</p>")
        elif line.startswith("- "):
            if in_ol:
                out.append("</ol>")
                in_ol = False
            if in_bq:
                out.append("</blockquote>")
                in_bq = False
            if not in_ul:
                out.append("<ul>")
                in_ul = True
            out.append(f"<li>{inline_md(line[2:])}</li>")
        elif re.match(r"^\d+\.\s+", line):
            if in_ul:
                out.append("</ul>")
                in_ul = False
            if in_bq:
                out.append("</blockquote>")
                in_bq = False
            if not in_ol:
                out.append("<ol>")
                in_ol = True
            item = re.sub(r"^\d+\.\s+", "", line)
            out.append(f"<li>{inline_md(item)}</li>")
        else:
            close_lists()
            out.append(f"<p>{inline_md(line)}</p>")

    close_lists()
    return "\n".join(out)


def build_all(core_only: bool = False) -> None:
    exam = json.loads((ROOT / "config/exam/snbt-2026-reference.json").read_text(encoding="utf-8"))
    competencies = json.loads((ROOT / "data/competencies.json").read_text(encoding="utf-8"))
    topics = json.loads((ROOT / "data/topics.json").read_text(encoding="utf-8"))

    lessons = []
    for lf in sorted((ROOT / "content/belajar").rglob("*.md")):
        if lf.name == "_index.md":
            continue
        fm, body = parse_front_matter(lf.read_text(encoding="utf-8"))
        extra = fm.get("extra", {})
        if extra.get("status", "published") != "published":
            continue
        lessons.append({
            "id": extra.get("id", lf.stem),
            "slug": fm.get("slug", lf.stem),
            "title": fm.get("title", lf.stem),
            "subtest_id": extra.get("subtest_id"),
            "topic_id": extra.get("topic_id"),
            "version": extra.get("version", 1),
            "estimated_minutes": extra.get("estimated_minutes", 10),
            "objectives": extra.get("objectives", []),
            "glossary": extra.get("glossary", []),
            "html": markdown_to_html(body),
            "source_path": str(lf.relative_to(ROOT)).replace("\\", "/"),
        })

    questions = []
    for qf in sorted((ROOT / "static/data/questions").rglob("*.json")):
        q = json.loads(qf.read_text(encoding="utf-8"))
        if q.get("status") != "published":
            continue
        if core_only and q.get("pack_id"):
            continue
        q["source_path"] = str(qf.relative_to(ROOT)).replace("\\", "/")
        questions.append(q)

    built_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    question_index = {
        "schema_version": 2,
        "built_at": built_at,
        "total_published": len(questions),
        "questions": questions,
    }
    (ROOT / "static/data/question-index.json").write_text(
        json.dumps(question_index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )

    catalog_bundle = {
        "schema_version": 2,
        "built_at": built_at,
        "exam_config": exam,
        "competencies": competencies,
        "topics": topics,
        "lessons": lessons,
        "question_counts_by_subtest": {
            st["id"]: sum(1 for q in questions if q["subtest_id"] == st["id"])
            for sec in exam["sections"]
            for st in sec["subtests"]
        },
    }
    (ROOT / "static/data/catalog-bundle.json").write_text(
        json.dumps(catalog_bundle, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    print(f"Indeks berhasil dibangun: {len(lessons)} materi, {len(questions)} soal published.")

    packs_dir = ROOT / "static/data/packs"
    packs_dir.mkdir(parents=True, exist_ok=True)
    pack_entries = []

    for sec in exam["sections"]:
        for st in sec["subtests"]:
            sid = st["id"]
            st_lessons = [l for l in lessons if l["subtest_id"] == sid]
            st_questions = [q for q in questions if q["subtest_id"] == sid]
            st_topics = [t for t in topics if t["subtest_id"] == sid]
            st_comps = [c for c in competencies if c["subtest_id"] == sid]
            pack_version = "2.0.0"
            pack_payload = {
                "pack_id": f"pack-{sid}",
                "version": pack_version,
                "built_at": built_at,
                "subtest": {**st, "section_id": sec["id"], "section_title": sec["title"], "section_short": sec["short_title"]},
                "topics": st_topics,
                "competencies": st_comps,
                "lessons": st_lessons,
                "questions": st_questions,
            }
            pack_file = packs_dir / f"pack-{sid}.json"
            raw_bytes = json.dumps(pack_payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
            pack_file.write_bytes(raw_bytes)
            pack_entries.append({
                "id": f"pack-{sid}",
                "subtest_id": sid,
                "code": st["code"],
                "title": st["title"],
                "section_short": sec["short_title"],
                "version": pack_version,
                "url": f"./static/data/packs/pack-{sid}.json",
                "size_bytes": len(raw_bytes),
                "lesson_count": len(st_lessons),
                "question_count": len(st_questions),
                "question_ids": [q["id"] for q in st_questions],
                "lesson_ids": [l["id"] for l in st_lessons],
            })

    manifest_payload = {
        "schema_version": 2,
        "built_at": built_at,
        "packs": pack_entries,
    }
    (packs_dir / "manifest.json").write_text(
        json.dumps(manifest_payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    print(f"Paket offline dibangun: {len(pack_entries)} paket di static/data/packs/.")

    tryout_src = ROOT / "config/exam/tryout-catalog.json"
    if tryout_src.exists():
        tryout_data = json.loads(tryout_src.read_text(encoding="utf-8"))
        if core_only:
            available_packs = {q.get("pack_id") for q in questions if q.get("pack_id")}
            tryout_data["tryouts"] = [
                t for t in tryout_data.get("tryouts", [])
                if not t.get("pack_id") or t.get("pack_id") in available_packs
            ]
        (ROOT / "static/data/tryout-catalog.json").write_text(
            json.dumps(tryout_data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        print(f"Katalog tryout disinkronkan: {len(tryout_data.get('tryouts', []))} simulasi.")


if __name__ == "__main__":
    import sys
    build_all(core_only="--core-only" in sys.argv)
