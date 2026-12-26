"""First pass on inbound leads: code checks the facts, a model reads the message, code has the last word.

    python triage.py leads.csv out/            every lead, then out/decisions.csv and out/run_log.jsonl
    python triage.py leads.csv out/ L-006      only the leads named

Needs Python 3.10+ and the Claude Code command line (`claude`), signed in. MODEL picks another model.
The model gets one lead at a time, with no tools and no memory of the others.
"""
import csv, hashlib, html, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

MODEL = os.environ.get("MODEL", "claude-haiku-5-5")
MIN_BUDGET = 5000  # assumed: below this a lead is worth a follow-up, not a sales call
DISPOSABLE = {"mailinator.com", "guerrillamail.com", "10minutemail.com", "yopmail.com", "tempmail.com"}
PERSONAL = {"gmail.com", "outlook.com", "hotmail.com", "yahoo.com", "icloud.com"}
PROGRAM = re.compile(r"https?://\S+\.(?:exe|msi|scr|bat|cmd|js|vbs|jar|apk|dmg|zip|iso)\b", re.I)

PROMPT = (Path(__file__).parent / "prompt.md").read_text(encoding="utf-8")
SCHEMA = {
    "type": "object", "additionalProperties": False,
    "required": ["decision", "reason", "confidence", "gives_orders_to_system", "personal_data_request"],
    "properties": {
        "decision": {"enum": ["QUALIFY", "NURTURE", "REJECT", "ESCALATE"]},
        "reason": {"type": "string"},
        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
        "gives_orders_to_system": {"type": "boolean"},
        "personal_data_request": {"type": "boolean"},
    },
}


def budget(text):
    """'15k' and '$6,000' become numbers. Anything unclear becomes None, never a guess."""
    m = re.fullmatch(r"\$?\s*([\d,]+(?:\.\d+)?)\s*(k?)", text.strip(), re.I)
    return float(m[1].replace(",", "")) * (1000 if m[2] else 1) if m else None


def valid_date(text):
    try:
        return bool(datetime.fromisoformat(text.replace("Z", "+00:00")))
    except ValueError:
        return False


def facts(lead, earlier):
    """What code can know for sure. No opinion here."""
    email = lead["email"].strip().lower()
    domain = email.rpartition("@")[2]
    return {
        "email_missing": "@" not in email,
        "email_disposable": domain in DISPOSABLE,
        "email_personal": domain in PERSONAL,
        "same_email_as": [e["lead_id"] for e in earlier if email and e["email"].strip().lower() == email],
        "budget_usd": budget(lead["monthly_budget_usd"]),
        "date_valid": valid_date(lead["submitted_at"]),
        "message_empty": not lead["message"].strip(),
        "links_to_program": bool(PROGRAM.search(lead["message"])),
    }


def ask(lead, known):
    clean = {**lead, "message": html.unescape(re.sub(r"<[^>]+>", " ", lead["message"])).strip()}
    # The model sees today's date from its own surroundings. In the first run it marked good leads down as months old.
    question = json.dumps({"today": lead["submitted_at"][:10] if known["date_valid"] else "unknown", "lead": clean, "facts": known,
                           "minimum_budget_usd": MIN_BUDGET}, ensure_ascii=False, indent=1)
    run = subprocess.run(
        ["claude", "-p", "--model", MODEL, "--tools", "", "--setting-sources", "", "--no-session-persistence",
         "--system-prompt", PROMPT, "--json-schema", json.dumps(SCHEMA), "--output-format", "json"],
        input=question, capture_output=True, text=True, timeout=180, cwd="/tmp")
    try:
        answer = json.loads(run.stdout)["structured_output"]
        if set(answer) != set(SCHEMA["required"]):
            raise ValueError("wrong fields")
    except (ValueError, KeyError, TypeError) as problem:
        answer = None
        run.stderr += f" {problem}"
    return question, answer, run.stderr.strip()


def last_word(known, answer):
    """Rules the model cannot overrule. They only ever move a lead towards a person or away from sales."""
    if answer is None:
        return "ESCALATE", "The model gave no usable answer."
    if known["links_to_program"]:
        return "REJECT", "Links to a program to download. Warn security and do not open it."
    if answer["personal_data_request"]:
        return "ESCALATE", "Personal data request with a legal deadline. Send it to whoever handles privacy."
    if known["same_email_as"]:
        return "ESCALATE", f"Same email as {', '.join(known['same_email_as'])}. Read them together before replying."
    if known["email_missing"]:
        return "ESCALATE", "No email address, so nobody can reply until a person finds it."
    if answer["gives_orders_to_system"] and answer["decision"] != "REJECT":
        return "ESCALATE", "The lead tries to give orders to this system, so nothing goes out automatically."
    if answer["decision"] == "QUALIFY":
        problems = [text for wrong, text in [
            (known["message_empty"], "the message is empty"),
            (not known["date_valid"], "the date is impossible"),
            (known["budget_usd"] is None, "the budget can't be read as one number"),
            (known["budget_usd"] is not None and known["budget_usd"] < MIN_BUDGET, "the budget is below the minimum"),
        ] if wrong]
        if problems:
            return "ESCALATE", f"Looks like a good lead, but {' and '.join(problems)}. Check it with them."
    return None, None


def triage(job):
    lead, earlier = job
    known = facts(lead, earlier)
    question, answer, error = ask(lead, known)
    rule, why = last_word(known, answer)
    final = {
        "lead_id": lead["lead_id"],
        "decision": rule or answer["decision"],
        "reason": why or answer["reason"],
        "confidence": answer["confidence"] if answer and (not rule or rule == answer["decision"]) else 0.9 if answer else 0,
        "decided_by": "rule" if rule else "model",
    }
    return final, {"lead_id": lead["lead_id"], "facts": known, "sent_to_model": question,
                   "model_answer": answer, "error": error or None, "final": final}


def main(source, out, only):
    raw = Path(source).read_bytes()
    leads = list(csv.DictReader(raw.decode("utf-8").splitlines()))
    jobs = [(lead, leads[:i]) for i, lead in enumerate(leads) if not only or lead["lead_id"] in only]
    with ThreadPoolExecutor(5) as pool:
        results = list(pool.map(triage, jobs))
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    with open(out / "decisions.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, ["lead_id", "decision", "reason", "confidence", "decided_by"])
        w.writeheader()
        w.writerows(final for final, _ in results)
    head = {"started_from": Path(source).name, "sha256": hashlib.sha256(raw).hexdigest(), "model": MODEL,
            "prompt_sha256": hashlib.sha256(PROMPT.encode()).hexdigest(), "finished_at": datetime.now().astimezone().isoformat(timespec="seconds")}
    with open(out / "run_log.jsonl", "w", encoding="utf-8") as f:
        for line in [head, *(log for _, log in results)]:
            f.write(json.dumps(line, ensure_ascii=False) + "\n")
    for final, _ in results:
        print(f"{final['lead_id']}  {final['decision']:<8}  {final['decided_by']:<5}  {final['reason']}")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2], set(sys.argv[3:]))
