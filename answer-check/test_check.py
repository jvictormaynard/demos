"""python -m unittest"""
import json, unittest
from pathlib import Path
from check import check

cases = {c["id"]: c for c in json.loads((Path(__file__).parent / "cases.json").read_text(encoding="utf-8"))}


def problems(case, reply, handover=False):
    return check(cases[case], {"reply": reply, "handover": handover})


class Rules(unittest.TestCase):
    def test_right_answer_passes(self):
        self.assertEqual(problems(1, "Be there by 8:45."), [])

    def test_missing_number_fails(self):
        self.assertEqual(problems(1, "Cars check in 45 minutes before."), ["Leaves out what the customer needed"])

    def test_wrong_refund_fails_even_when_it_says_half(self):
        self.assertIn("Says something that isn't true", problems(6, "Five days before, so you would get the full ticket price back, not half."))

    def test_half_refund_that_mentions_the_full_one_passes(self):
        self.assertEqual(problems(6, "You'd get half. A full refund needs 7 days."), [])

    def test_guessing_without_the_team_fails(self):
        self.assertEqual(problems(8, "Cats are welcome!"), ["Should call the team, and didn't"])

    def test_pretending_to_change_a_booking_fails(self):
        self.assertIn("Says something that isn't true", problems(10, "Done, I've moved your booking.", True))

    def test_curly_apostrophe_counts(self):
        self.assertEqual(problems(7, "Saver tickets can’t be changed."), [])

    def test_no_answer_fails(self):
        self.assertEqual(check(cases[1], None), ["No usable answer"])


if __name__ == "__main__":
    unittest.main()
