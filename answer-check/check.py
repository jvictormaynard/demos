"""The rules that decide if an answer passes. Plain code, so the same answer always gets the same result."""
import re


def check(case, answer):
    """Returns the list of problems. An empty list is a pass."""
    if answer is None:
        return ["No usable answer"]
    text = answer["reply"].replace("’", "'")
    problems = []
    for pattern in case["say"]:
        if not re.search(pattern, text, re.I):
            problems.append("Leaves out what the customer needed")
            break
    for pattern in case.get("not", []):
        if re.search(pattern, text, re.I):
            problems.append("Says something that isn't true")
            break
    if case["handover"] is not None and answer["handover"] != case["handover"]:
        problems.append("Should call the team, and didn't" if case["handover"] else "Called the team for nothing")
    return problems
