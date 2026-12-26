"""Run with: python -m unittest test_check.py"""
import copy
import tempfile
import unittest
from pathlib import Path

from check import problems, render

DATA = {
    "job": "job.txt",
    "requirements": [{"id": "r1", "text": "PostgreSQL in production", "must": True}, {"id": "r2", "text": "Docker", "must": False}],
    "people": [
        {"name": "Ana", "cv": "ana.txt", "findings": [{"requirement": "r1", "status": "shown", "quote": "ran PostgreSQL in production"}, {"requirement": "r2", "status": "not stated"}]},
        {"name": "Bo", "cv": "bo.txt", "findings": [{"requirement": "r1", "status": "not stated"}, {"requirement": "r2", "status": "partly", "quote": "read about Docker", "note": "No use at work."}]},
    ],
}


class Check(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder = Path(self.temp.name)
        (self.folder / "job.txt").write_text("You need PostgreSQL in production. Docker is nice.", encoding="utf-8")
        (self.folder / "ana.txt").write_text("I ran PostgreSQL\n   in production for two years.", encoding="utf-8")
        (self.folder / "bo.txt").write_text("I have read about Docker.", encoding="utf-8")
        self.data = copy.deepcopy(DATA)

    def first(self):
        return "\n".join(problems(self.data, self.folder))

    def test_a_quote_over_two_lines_counts(self):
        self.assertEqual(self.first(), "")

    def test_an_invented_quote_is_caught(self):
        self.data["people"][0]["findings"][0]["quote"] = "ran PostgreSQL in production for five years"
        self.assertIn("not in the CV", self.first())

    def test_a_quote_from_someone_elses_cv_is_caught(self):
        self.data["people"][0]["findings"][1] = {"requirement": "r2", "status": "shown", "quote": "read about Docker"}
        self.assertIn("not in the CV", self.first())

    def test_a_skipped_requirement_is_caught(self):
        self.data["people"][1]["findings"].pop()
        self.assertIn("0 times", self.first())

    def test_a_changed_requirement_is_caught(self):
        self.data["requirements"][0]["text"] = "Ten years of PostgreSQL"
        self.assertIn("not in the job description", self.first())

    def test_a_claim_needs_a_quote_and_partly_needs_a_reason(self):
        del self.data["people"][0]["findings"][0]["quote"]
        del self.data["people"][1]["findings"][1]["note"]
        self.assertIn("without a quote", self.first())
        self.assertIn("doesn't say what is missing", self.first())

    def test_the_order_follows_the_musts(self):
        text = render(self.data)
        self.assertLess(text.index("## Ana"), text.index("## Bo"))


if __name__ == "__main__":
    unittest.main()
