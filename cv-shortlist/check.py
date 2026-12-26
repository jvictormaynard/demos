"""Check a shortlist against the CVs it quotes, then write it as Markdown.

    python check.py shortlist.json shortlist.md

Nothing is written when a quote is not in the CV, or when a requirement was skipped.
"""
import json
import re
import sys
from pathlib import Path

STATUSES = ("shown", "partly", "not stated")


def flat(text):
    """Line breaks and curly quotes differ between a CV and a copy of it. The words may not."""
    for a, b in (("’", "'"), ("‘", "'"), ("“", '"'), ("”", '"'), ("–", "-"), (" ", " ")):
        text = text.replace(a, b)
    return re.sub(r"\s+", " ", text).strip().lower()


def problems(data, folder):
    found = []
    job = flat((folder / data["job"]).read_text(encoding="utf-8"))
    ids = [r["id"] for r in data["requirements"]]
    if len(set(ids)) != len(ids):
        found.append("Two requirements share the same id.")
    for r in data["requirements"]:
        if not flat(r["text"]) or flat(r["text"]) not in job:
            found.append(f"{r['id']}: these words are not in the job description: {r['text']}")
    for person in data["people"]:
        who, path = person["name"], folder / person["cv"]
        if not path.is_file():
            found.append(f"{who}: there is no file {person['cv']}")
            continue
        cv = flat(path.read_text(encoding="utf-8"))
        seen = [f["requirement"] for f in person["findings"]]
        for i in ids:
            if seen.count(i) != 1:
                found.append(f"{who}: requirement {i} appears {seen.count(i)} times instead of once")
        for f in person["findings"]:
            where, quote = f"{who}, {f['requirement']}", flat(f.get("quote", ""))
            if f["requirement"] not in ids:
                found.append(f"{where}: unknown requirement")
            if f["status"] not in STATUSES:
                found.append(f"{where}: unknown status {f['status']}")
            elif f["status"] == "not stated":
                if quote:
                    found.append(f"{where}: marked as not stated, but it has a quote")
            elif not quote:
                found.append(f"{where}: marked as {f['status']} without a quote")
            elif quote not in cv:
                found.append(f"{where}: these words are not in the CV: {f['quote']}")
            if f["status"] == "partly" and not f.get("note", "").strip():
                found.append(f"{where}: partly shown, but it doesn't say what is missing")
    return found


def musts_shown(person, musts):
    return sum(f["requirement"] in musts and f["status"] == "shown" for f in person["findings"])


def render(data):
    wording = {r["id"]: r["text"] for r in data["requirements"]}
    musts = {r["id"] for r in data["requirements"] if r.get("must")}
    order = [r["id"] for r in sorted(data["requirements"], key=lambda r: not r.get("must"))]
    people = sorted(data["people"], key=lambda p: (-musts_shown(p, musts), p["name"]))
    out = ["# Shortlist", "", "Ordered by how many musts the CV shows. \"Not stated\" means nobody asked yet, not that the person lacks it. Every quote was checked against the CV.", ""]
    for p in people:
        by_id = {f["requirement"]: f for f in p["findings"]}
        out += [f"## {p['name']}", "", f"Shows {musts_shown(p, musts)} of {len(musts)} musts. CV: `{p['cv']}`", "", "| Requirement | | What the CV says |", "|---|---|---|"]
        for i in order:
            f = by_id[i]
            said = '"' + " ".join(f["quote"].split()) + '"' if f.get("quote") else ""
            if f.get("note"):
                said = f"{said} {f['note']}".strip()
            cells = (wording[i] + (" (must)" if i in musts else ""), f["status"], said)
            out.append("| " + " | ".join(c.replace("|", "\\|") for c in cells) + " |")
        if p.get("questions"):
            out += ["", "To ask:", ""] + [f"- {q}" for q in p["questions"]]
        out.append("")
    return "\n".join(out)


if __name__ == "__main__":
    source, target = Path(sys.argv[1]), Path(sys.argv[2])
    data = json.loads(source.read_text(encoding="utf-8"))
    bad = problems(data, source.parent)
    if bad:
        print("Not written. Fix these first:", *bad, sep="\n- ")
        sys.exit(1)
    target.write_text(render(data), encoding="utf-8")
    print(f"Checked {sum(bool(f.get('quote')) for p in data['people'] for f in p['findings'])} quotes. Wrote {target}.")
