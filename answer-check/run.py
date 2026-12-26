"""Asks every question to each version of the instructions, three times, and writes results.json.

    python run.py          needs Python 3.10+ and the Claude Code command line (`claude`), signed in
    python run.py c        only the versions named, and keeps the other saved answers
    python run.py --check  only applies the rules again to the answers already saved
"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from check import check

HERE = Path(__file__).parent
MODEL = os.environ.get("MODEL", "claude-haiku-5-5")
RUNS = 3
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["reply", "handover"],
          "properties": {"reply": {"type": "string"}, "handover": {"type": "boolean"}}}
cases = json.loads((HERE / "cases.json").read_text(encoding="utf-8"))
pages = (HERE / "help.md").read_text(encoding="utf-8")


def ask(job):
    version, case, _ = job
    prompt = (HERE / f"version-{version}.txt").read_text(encoding="utf-8").replace("{help}", pages)
    run = subprocess.run(["claude", "-p", "--model", MODEL, "--tools", "", "--setting-sources", "", "--no-session-persistence",
                          "--system-prompt", prompt, "--json-schema", json.dumps(SCHEMA), "--output-format", "json"],
                         input=case["ask"], capture_output=True, text=True, timeout=180, cwd="/tmp")
    try:
        answer = json.loads(run.stdout)["structured_output"]
        return answer if set(answer) == {"reply", "handover"} else None
    except (ValueError, KeyError, TypeError):
        return None


out = HERE / "results.json"
saved = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {"answers": {}}
if "--check" not in sys.argv:
    jobs = [(v, c, n) for v in (sys.argv[1:] or "abc") for c in cases for n in range(RUNS)]
    with ThreadPoolExecutor(6) as pool:
        answers = list(pool.map(ask, jobs))
    saved |= {"model": MODEL, "date": date.today().isoformat()}
    saved["answers"] |= {v: {} for v, _, _ in jobs}
    for (v, c, _), answer in zip(jobs, answers):
        saved["answers"][v].setdefault(str(c["id"]), []).append({"answer": answer})
for v, by_case in saved["answers"].items():
    for case in cases:
        for one in by_case[str(case["id"])]:
            one["problems"] = check(case, one["answer"])
out.write_text(json.dumps(saved, ensure_ascii=False, indent=1), encoding="utf-8")
for v, by_case in saved["answers"].items():
    good = sum(not one["problems"] for runs in by_case.values() for one in runs)
    always = sum(all(not one["problems"] for one in runs) for runs in by_case.values())
    print(f"version {v}: {good} of {len(cases) * RUNS} answers pass, {always} of {len(cases)} questions pass every time")
