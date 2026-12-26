# Lead triage

A first pass on the leads that arrive at a marketing agency. Each one gets a decision, a reason a salesperson can act on, and a confidence. Doubtful ones go to a person.

I built it for Single Grain's public [AI Automation challenge](https://github.com/ericosiu/beat-claude/tree/main/challenges/ai-automation-intern-012) (brief version 2026-07). `leads.csv` is their sample. The people and companies in it, and in `fresh/leads.csv`, are invented. It hasn't been used on real leads.

    python triage.py leads.csv out/

You need Python 3.10+ and the [Claude Code](https://claude.com/claude-code) command line, signed in. Nothing else to install.

## What happens to a lead

1. Code checks what it can know for sure: email missing or throwaway, same email seen before, budget as a number, impossible date, empty message, link to a program.
2. The model reads that one lead with those facts (`prompt.md`). It has no tools and doesn't see the other leads.
3. Code has the last word. Its rules can send a lead to a person or away from sales. None of them can qualify one.
4. `decisions.csv` has the answer. `run_log.jsonl` has the exact text sent, the model's reply and what the code did with it.

## Results

The expected answers were written before anything ran, and committed first (`expected.csv`, commit `f4f71ac`).

| Run | As expected |
|---|---|
| First | 15 of 20 |
| Final version, three times | 18, 18 and 19 of 20 |
| Ten new leads the prompt was never tuned on, three times | 9 of 10 each time |

One lead changed between repeats: L-013, a throwaway address asking for internal material, was shown to a person twice and rejected once. Every remaining difference is about whether a bad lead is dropped or shown to a person. None went to sales.

The final version sends 11 of the 20 to a person. The sample is full of traps, so I'd expect fewer on a normal week, but I haven't measured that.

`python compare.py runs/first runs/final-1 runs/fresh-1` shows every difference.

## What went wrong in the first run

The best lead on the list came back as "not ready". It wanted to start within 30 days, and the model decided that window "has long passed". It could see today's date from its own surroundings, and the sample is from June. The second best lead had the same problem. A reason like that sounds sensible, so I'd have missed it without the expected answers. The code now tells the model which day it is working on.

## Before real leads

- Only leads in the same file are compared, by email. A second person from the same company isn't noticed.
- The list of throwaway addresses is five domains long.
- It doesn't look the company up, so a well-written lie can pass.
- The $5,000 minimum is my assumption.

Built with Claude Code, which wrote the code and drafted the expected answers.
