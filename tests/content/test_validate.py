import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SPEC = importlib.util.spec_from_file_location("validate_content", ROOT / "scripts/validate-content.py")
MOD = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(MOD)


class TestContentValidation(unittest.TestCase):
    def test_repository_content_passes(self):
        errors, stats = MOD.run_validation(ROOT)
        self.assertEqual(errors, [], f"Seharusnya 0 error, ditemukan: {errors}")
        self.assertEqual(stats["subtests"], 7)
        self.assertGreaterEqual(stats["lessons"], 14)
        self.assertGreaterEqual(stats["questions"], 70)
        self.assertGreaterEqual(stats["type_counts"]["complex_table"], 5)
        self.assertGreaterEqual(stats["type_counts"]["multi_select"], 5)
        self.assertGreaterEqual(stats["type_counts"]["short_answer"], 5)

    def test_rejects_invalid_answer_key_and_missing_hints(self):
        bad_q = {
            "id": "q-pu-bad",
            "version": 1,
            "status": "published",
            "type": "single_choice",
            "subtest_id": "pu",
            "topic_id": "pu-logika-deduktif",
            "competency_ids": ["pu-deduktif"],
            "difficulty_editorial": "dasar",
            "stimulus": {"type": "text", "content": "Test"},
            "prompt": "Test?",
            "options": [
                {"id": "A", "text": "1"},
                {"id": "B", "text": "2"},
                {"id": "C", "text": "3"},
                {"id": "D", "text": "4"}
            ],
            "answer_key": "Z",
            "hints": ["Cuma satu"],
            "explanation": {"concept": "X", "steps": ["1"], "option_feedback": {}},
            "source": {"type": "original", "reference": "test"},
            "license": "CC-BY-SA-4.0",
            "review": {"author": "a", "reviewed_at": "2026-12-13"}
        }
        errs = MOD.validate_question(bad_q, {"pu-logika-deduktif"}, {"pu-deduktif"}, "bad.json")
        self.assertTrue(any("answer_key" in e for e in errs))
        self.assertTrue(any("hints" in e for e in errs))
        self.assertTrue(any("option_feedback" in e for e in errs))

    def test_validates_complex_table_and_short_answer_formats(self):
        bad_tbl = {
            "id": "q-pu-tbl-bad",
            "version": 1,
            "status": "published",
            "type": "complex_table",
            "subtest_id": "pu",
            "topic_id": "pu-logika-deduktif",
            "competency_ids": ["pu-deduktif"],
            "difficulty_editorial": "menengah",
            "stimulus": {"type": "text", "content": "Test"},
            "prompt": "Test?",
            "columns": ["Benar", "Salah"],
            "statements": [{"id": "S1", "text": "Satu"}, {"id": "S2", "text": "Dua"}],
            "answer_key": {"S1": "Benar", "S2": "InvalidValue"},
            "hints": ["H1", "H2"],
            "explanation": {"concept": "X", "steps": ["1"], "statement_feedback": {"S1": "ok"}},
            "source": {"type": "original", "reference": "test"},
            "license": "CC-BY-SA-4.0",
            "review": {"author": "a", "reviewed_at": "2026-12-13"}
        }
        errs = MOD.validate_question(bad_tbl, {"pu-logika-deduktif"}, {"pu-deduktif"}, "bad_tbl.json")
        self.assertTrue(any("answer_key" in e for e in errs))
        self.assertTrue(any("statement_feedback" in e for e in errs))


if __name__ == "__main__":
    unittest.main()
