import json, unittest
from pathlib import Path
from extract import build, numbers, problem

HERE = Path(__file__).parent
TEXTS = {p.name: p.read_text(encoding="utf-8") for p in (HERE / "docs").glob("*.txt")}
SHEET = TEXTS["pack-datasheet.txt"]


def claim(field, value, quote):
    return {"field": field, "value": value, "quote": quote}


class Checks(unittest.TestCase):
    def test_a_made_up_quote_is_refused(self):
        self.assertIn("not in the document", problem(claim("weight", 118, "The module weighs 118 kg"), SHEET))

    def test_a_number_the_quote_does_not_hold_is_refused(self):
        self.assertIn("not in the quote", problem(claim("rated_capacity", 290, "280 Ah"), SHEET))

    def test_german_and_english_numbers(self):
        self.assertIn(6000, numbers("6.000 Zyklen"))
        self.assertIn(5.42, numbers("5,42 kg"))
        self.assertIn(123.5, numbers("123.5 kg"))

    def test_two_documents_that_disagree_are_a_conflict(self):
        r = build({"pack-datasheet.txt": [claim("weight", 118, "118 kg")], "email-from-assembly.txt": [claim("weight", 123.5, "123.5 kg")]}, TEXTS)
        self.assertEqual(r["fields"]["weight"]["status"], "conflict")
        self.assertEqual(len(r["fields"]["weight"]["sources"]), 2)

    def test_a_field_nobody_states_stays_missing(self):
        self.assertEqual(build({}, TEXTS)["fields"]["recycled_lithium"]["status"], "missing")

    def test_the_published_result_matches_the_kept_answers(self):
        answers = json.loads((HERE / "answers.json").read_text(encoding="utf-8"))
        self.assertEqual(build(answers, TEXTS), json.loads((HERE / "result.json").read_text(encoding="utf-8")))


if __name__ == "__main__":
    unittest.main()
