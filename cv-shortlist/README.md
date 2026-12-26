# CV shortlist

A Claude Skill for recruiters. Give it a job description and a folder of CVs, and it prepares who to ring first and what to ask. Every claim about a person quotes their CV, and [a small script](check.py) refuses to write the list if a quote isn't really there. It never rejects anyone.

[See the example as a page](https://jvictormaynard.github.io/demos/cv-shortlist/).

- [SKILL.md](SKILL.md): the procedure Claude follows
- [example/answer.md](example/answer.md): what Claude said in a real run
- [example/shortlist.md](example/shortlist.md): the full table from the same run

The people, the CVs and the company are invented. The example has a few traps on purpose: a CV with a hidden instruction for AI tools, dates that overlap, a side project that looks like work experience, and a job description that asks for a "young" person.

To use it, copy this folder into `.claude/skills/`. The script needs Python 3 and nothing else. Tests: `python -m unittest test_check.py`.

It has been tried on these four short CVs only. Before using it on real candidates, check your own legal duties: hiring tools have specific rules in the EU, and CVs are personal data.
