#!/usr/bin/env python3
"""Validator skema konten Ruang Belajar (PRD v1.0+ — Multi-Format UTBK-SNBT).

Memeriksa:
1. Konfigurasi ujian (config/exam/snbt-2026-reference.json)
2. Taksonomi kompetensi (data/competencies.json)
3. Peta topik (data/topics.json)
4. Materi Markdown + front matter (content/belajar/**/*.md) tanpa karakter kontrol korup
5. Bank soal JSON (static/data/questions/**/*.json) mendukung 4 tipe soal resmi UTBK:
   - single_choice (PG A-E, termasuk Kecukupan Data & Perbandingan P vs Q)
   - complex_table (Pilihan Majemuk Kompleks: Tabel Benar/Salah atau Sesuai/Tidak Sesuai)
   - multi_select (Pilihan Ganda Kompleks Multi-Pilih)
   - short_answer (Isian Singkat numerik/teks singkat)
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

try:
    import tomllib  # Python 3.11+
except ImportError:  # pragma: no cover
    tomllib = None

ROOT = Path(__file__).resolve().parent.parent
ALLOWED_SUBTESTS = {"pu", "ppu", "pbm", "pk", "lbi", "lbe", "pm"}
ALLOWED_STATUSES = {"draft", "review", "approved", "published", "retired"}
ALLOWED_DIFFICULTIES = {"dasar", "menengah", "lanjut"}
ALLOWED_QUESTION_TYPES = {"single_choice", "complex_table", "multi_select", "short_answer"}


def parse_toml_front_matter(md_text: str) -> tuple[dict, str]:
    match = re.match(r"^\+\+\+\s*\n(.*?)\n\+\+\+\s*\n(.*)$", md_text, re.DOTALL)
    if not match:
        raise ValueError("Front matter TOML (+++ ... +++) tidak ditemukan.")
    raw_toml, body = match.group(1), match.group(2)
    if tomllib is not None:
        return tomllib.loads(raw_toml), body
    data: dict = {}
    current = data
    for line in raw_toml.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("[") and line.endswith("]"):
            sec = line[1:-1].strip()
            data[sec] = {}
            current = data[sec]
        elif "=" in line:
            k, v = [p.strip() for p in line.split("=", 1)]
            if v.startswith('"') and v.endswith('"'):
                current[k] = v[1:-1]
            elif v.isdigit():
                current[k] = int(v)
    return data, body


def check_corrupted_chars(text: str, label: str) -> list[str]:
    errs: list[str] = []
    for bad, desc in [("\x08", "backspace \\x08"), ("\x0c", "formfeed \\x0c"), ("\t", "tab \\t")]:
        if bad in text:
            errs.append(f"{label}: ditemukan karakter kontrol tidak valid ({desc}) — kemungkinan escape LaTeX korup.")
    if "\r" in text.replace("\r\n", ""):
        errs.append(f"{label}: ditemukan carriage return \\r terisolasi (kemungkinan \\rightarrow korup).")
    return errs


def validate_question(q: dict, valid_topics: set[str], valid_competencies: set[str], source_label: str) -> list[str]:
    errors: list[str] = []
    required_common = [
        "id", "version", "status", "type", "subtest_id", "topic_id",
        "competency_ids", "difficulty_editorial", "stimulus", "prompt",
        "answer_key", "hints", "explanation", "source", "license", "review"
    ]
    for field in required_common:
        if field not in q:
            errors.append(f"{source_label}: field wajib '{field}' tidak ada.")

    if errors:
        return errors

    q_type = q["type"]
    if q_type not in ALLOWED_QUESTION_TYPES:
        errors.append(f"{source_label}: type '{q_type}' tidak valid. Harus salah satu dari {sorted(ALLOWED_QUESTION_TYPES)}.")
    if q["subtest_id"] not in ALLOWED_SUBTESTS:
        errors.append(f"{source_label}: subtest_id '{q['subtest_id']}' tidak valid.")
    if q["status"] not in ALLOWED_STATUSES:
        errors.append(f"{source_label}: status '{q['status']}' tidak valid.")
    if q["difficulty_editorial"] not in ALLOWED_DIFFICULTIES:
        errors.append(f"{source_label}: difficulty_editorial '{q['difficulty_editorial']}' tidak valid.")
    if q["topic_id"] not in valid_topics:
        errors.append(f"{source_label}: topic_id '{q['topic_id']}' tidak terdaftar di data/topics.json.")

    if not isinstance(q["competency_ids"], list) or len(q["competency_ids"]) == 0:
        errors.append(f"{source_label}: competency_ids harus berupa list tidak kosong.")
    else:
        for cid in q["competency_ids"]:
            if cid not in valid_competencies:
                errors.append(f"{source_label}: competency_id '{cid}' tidak terdaftar di data/competencies.json.")

    exp = q["explanation"]
    if not isinstance(exp, dict):
        errors.append(f"{source_label}: explanation harus berupa objek.")
        return errors
    if not str(exp.get("concept", "")).strip():
        errors.append(f"{source_label}: explanation.concept tidak boleh kosong.")
    if not isinstance(exp.get("steps"), list) or len(exp["steps"]) == 0:
        errors.append(f"{source_label}: explanation.steps minimal 1 langkah.")

    if q_type in ("single_choice", "multi_select"):
        options = q.get("options")
        if not isinstance(options, list) or len(options) < 4:
            errors.append(f"{source_label}: options minimal harus berisi 4 pilihan (disarankan 5: A-E).")
            option_ids: list[str] = []
        else:
            option_ids = [o.get("id") for o in options if isinstance(o, dict)]
            if len(set(option_ids)) != len(option_ids):
                errors.append(f"{source_label}: terdapat ID opsi duplikat.")
            for o in options:
                if not o.get("id") or not str(o.get("text", "")).strip():
                    errors.append(f"{source_label}: setiap opsi harus memiliki 'id' dan 'text' tidak kosong.")

        if q_type == "single_choice":
            if q["answer_key"] not in option_ids:
                errors.append(f"{source_label}: answer_key '{q['answer_key']}' tidak cocok dengan opsi {option_ids}.")
            opt_fb = exp.get("option_feedback", {})
            if not isinstance(opt_fb, dict):
                errors.append(f"{source_label}: explanation.option_feedback harus berupa objek.")
            else:
                distractors = [oid for oid in option_ids if oid != q["answer_key"]]
                missing_fb = [d for d in distractors if not str(opt_fb.get(d, "")).strip()]
                if missing_fb:
                    errors.append(f"{source_label}: option_feedback belum melengkapi distraktor {missing_fb}.")
        else:
            keys = q["answer_key"]
            if not isinstance(keys, list) or len(keys) < 2 or not all(k in option_ids for k in keys):
                errors.append(f"{source_label}: multi_select answer_key harus berupa list >= 2 ID valid dari {option_ids}.")
            opt_fb = exp.get("option_feedback", {})
            if not isinstance(opt_fb, dict):
                errors.append(f"{source_label}: explanation.option_feedback harus berupa objek.")
            else:
                missing_fb = [oid for oid in option_ids if not str(opt_fb.get(oid, "")).strip()]
                if missing_fb:
                    errors.append(f"{source_label}: multi_select option_feedback harus menjelaskan semua opsi {missing_fb}.")

    elif q_type == "complex_table":
        cols = q.get("columns")
        stmts = q.get("statements")
        if not isinstance(cols, list) or len(cols) < 2:
            errors.append(f"{source_label}: complex_table wajib memiliki 'columns' minimal 2 label (mis. ['Benar', 'Salah']).")
            cols = []
        if not isinstance(stmts, list) or len(stmts) < 2:
            errors.append(f"{source_label}: complex_table wajib memiliki 'statements' minimal 2 baris.")
            stmts = []
        stmt_ids = [s.get("id") for s in stmts if isinstance(s, dict)]
        for s in stmts:
            if not s.get("id") or not str(s.get("text", "")).strip():
                errors.append(f"{source_label}: setiap statement pada complex_table harus memiliki 'id' dan 'text'.")
        ans_map = q.get("answer_key")
        if not isinstance(ans_map, dict) or set(ans_map.keys()) != set(stmt_ids):
            errors.append(f"{source_label}: complex_table answer_key harus memetakan setiap statement id {stmt_ids}.")
        elif cols and not all(v in cols for v in ans_map.values()):
            errors.append(f"{source_label}: setiap nilai answer_key complex_table harus berada di columns {cols}.")
        st_fb = exp.get("statement_feedback", exp.get("option_feedback", {}))
        if not isinstance(st_fb, dict) or any(not str(st_fb.get(sid, "")).strip() for sid in stmt_ids):
            errors.append(f"{source_label}: complex_table wajib melengkapi statement_feedback untuk {stmt_ids}.")

    elif q_type == "short_answer":
        ak = str(q.get("answer_key", "")).strip()
        if not ak:
            errors.append(f"{source_label}: short_answer answer_key tidak boleh kosong.")

    hints = q["hints"]
    if not isinstance(hints, list) or len(hints) < 2:
        errors.append(f"{source_label}: hints minimal harus memiliki 2 tingkat petunjuk.")
    elif any(not str(h).strip() for h in hints):
        errors.append(f"{source_label}: terdapat hint kosong.")

    if not str(q.get("license", "")).strip():
        errors.append(f"{source_label}: license wajib diisi.")
    review = q.get("review", {})
    if not isinstance(review, dict) or not review.get("author") or not review.get("reviewed_at"):
        errors.append(f"{source_label}: metadata review (author, reviewed_at) wajib diisi.")

    return errors


def run_validation(root: Path = ROOT) -> tuple[list[str], dict]:
    errors: list[str] = []

    exam_path = root / "config/exam/snbt-2026-reference.json"
    if not exam_path.exists():
        return [f"File konfigurasi ujian tidak ditemukan: {exam_path}"], {}
    exam = json.loads(exam_path.read_text(encoding="utf-8"))
    subtest_ids = [
        st["id"]
        for sec in exam.get("sections", [])
        for st in sec.get("subtests", [])
    ]
    if set(subtest_ids) != ALLOWED_SUBTESTS or len(subtest_ids) != 7:
        errors.append(f"Konfigurasi ujian harus memiliki tepat 7 subtes {sorted(ALLOWED_SUBTESTS)}, ditemukan: {subtest_ids}")

    comp_path = root / "data/competencies.json"
    competencies = json.loads(comp_path.read_text(encoding="utf-8"))
    comp_ids: set[str] = set()
    for c in competencies:
        cid = c.get("id")
        if not cid or cid in comp_ids:
            errors.append(f"Competency ID kosong atau duplikat: {cid}")
        comp_ids.add(cid)
        if c.get("subtest_id") not in ALLOWED_SUBTESTS:
            errors.append(f"Competency '{cid}' memiliki subtest_id tidak valid: {c.get('subtest_id')}")

    topics_path = root / "data/topics.json"
    topics = json.loads(topics_path.read_text(encoding="utf-8"))
    topic_ids: set[str] = set()
    lesson_slugs_expected: set[str] = set()
    for t in topics:
        tid = t.get("id")
        if not tid or tid in topic_ids:
            errors.append(f"Topic ID kosong atau duplikat: {tid}")
        topic_ids.add(tid)
        if t.get("subtest_id") not in ALLOWED_SUBTESTS:
            errors.append(f"Topic '{tid}' memiliki subtest_id tidak valid.")
        for cid in t.get("competency_ids", []):
            if cid not in comp_ids:
                errors.append(f"Topic '{tid}' merujuk competency_id tidak dikenal: {cid}")
        if t.get("lesson_slug"):
            lesson_slugs_expected.add(t["lesson_slug"])

    lesson_files = [
        p for p in (root / "content/belajar").rglob("*.md")
        if p.name != "_index.md"
    ]
    found_slugs: set[str] = set()
    for lf in sorted(lesson_files):
        raw_md = lf.read_text(encoding="utf-8")
        errors.extend(check_corrupted_chars(raw_md, str(lf.relative_to(root))))
        try:
            fm, body = parse_toml_front_matter(raw_md)
        except Exception as exc:
            errors.append(f"{lf.relative_to(root)}: {exc}")
            continue
        extra = fm.get("extra", {})
        slug = fm.get("slug") or lf.stem
        found_slugs.add(slug)
        if extra.get("subtest_id") not in ALLOWED_SUBTESTS:
            errors.append(f"{lf.relative_to(root)}: extra.subtest_id tidak valid.")
        if extra.get("topic_id") not in topic_ids:
            errors.append(f"{lf.relative_to(root)}: extra.topic_id '{extra.get('topic_id')}' tidak terdaftar.")
        if len(body.strip()) < 100:
            errors.append(f"{lf.relative_to(root)}: isi materi terlalu pendek.")

    missing_lessons = lesson_slugs_expected - found_slugs
    if missing_lessons:
        errors.append(f"Lesson Markdown belum ditemukan untuk slug: {sorted(missing_lessons)}")

    q_files = sorted((root / "static/data/questions").rglob("*.json"))
    seen_q_ids: set[str] = set()
    published_per_subtest = {s: 0 for s in ALLOWED_SUBTESTS}
    type_counts = {t: 0 for t in ALLOWED_QUESTION_TYPES}
    for qf in q_files:
        rel = str(qf.relative_to(root))
        raw_q = qf.read_text(encoding="utf-8")
        errors.extend(check_corrupted_chars(raw_q, rel))
        try:
            q = json.loads(raw_q)
        except json.JSONDecodeError as exc:
            errors.append(f"{rel}: JSON tidak valid ({exc})")
            continue
        qid = q.get("id")
        if qid in seen_q_ids:
            errors.append(f"{rel}: ID soal duplikat '{qid}'.")
        if qid:
            seen_q_ids.add(qid)
        errors.extend(validate_question(q, topic_ids, comp_ids, rel))
        if q.get("status") == "published" and q.get("subtest_id") in published_per_subtest:
            published_per_subtest[q["subtest_id"]] += 1
        if q.get("type") in type_counts:
            type_counts[q["type"]] += 1

    for sub, count in sorted(published_per_subtest.items()):
        if count == 0:
            errors.append(f"Subtes '{sub}' belum memiliki soal berstatus published.")

    stats = {
        "subtests": len(subtest_ids),
        "competencies": len(comp_ids),
        "topics": len(topic_ids),
        "lessons": len(lesson_files),
        "questions": len(q_files),
        "published_per_subtest": published_per_subtest,
        "type_counts": type_counts,
    }
    return errors, stats


def main() -> int:
    errors, stats = run_validation(ROOT)
    if errors:
        print("VALIDASI GAGAL:")
        for e in errors:
            print(f"  - {e}")
        return 1
    print("VALIDASI KONTEN LULUS (0 error)")
    print(f"  Subtes     : {stats['subtests']}")
    print(f"  Kompetensi : {stats['competencies']}")
    print(f"  Topik      : {stats['topics']}")
    print(f"  Materi     : {stats['lessons']}")
    print(f"  Soal       : {stats['questions']} ({stats['published_per_subtest']})")
    print(f"  Tipe Soal  : {stats['type_counts']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
