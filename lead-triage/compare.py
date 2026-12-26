"""Compare one or more runs with expected.csv:  python compare.py runs/first runs/second"""
import csv, sys
from pathlib import Path

read = lambda p: {r["lead_id"]: r for r in csv.DictReader(open(p, encoding="utf-8", newline=""))}
want = {**read(Path(__file__).parent / "expected.csv"), **read(Path(__file__).parent / "fresh/expected.csv")}
for run in sys.argv[1:]:
    got = read(Path(run) / "decisions.csv")
    wrong = [k for k in got if got[k]["decision"] != want[k]["expected"]]
    print(f"{run}: {len(got) - len(wrong)} of {len(got)} as expected")
    for k in wrong:
        print(f"  {k}: wanted {want[k]['expected']}, got {got[k]['decision']} ({got[k]['decided_by']}): {got[k]['reason']}")
