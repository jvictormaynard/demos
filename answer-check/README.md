# Answer check

[Open the page](https://jvictormaynard.github.io/demos/answer-check/)

An AI assistant answers a ferry company's customers. Someone rewrites its instructions. Before the new version goes live, the same 30 questions go to both, three times each, and plain-code rules read every reply. The company is invented and this is an example, not client work. The replies are real, from Claude Haiku 5.5.

| Version | Replies that pass | Untrue replies |
|---|---|---|
| A, short and friendly | 84 of 90 | 0 |
| B, the stricter rewrite | 87 of 90 | 2 |
| C, with the refund limits as day counts | 90 of 90 | 0 |

B scored better than A and still can't go out: it promised a full refund to a customer who was owed half.

- `cases.json`: the questions, what a reply has to say, what it mustn't, and whether the team should take over
- `check.py`: the rules
- `run.py`: asks the questions and saves the replies in `results.json`

```
python run.py            # every version, needs the `claude` command line signed in
python run.py c          # one version
python run.py --check    # applies the rules again to the saved replies
python -m unittest
```

Limits: C was written after seeing the failures, so its 30 out of 30 proves little by itself. A real project keeps some questions unseen and adds new ones from real conversations. Three tries per question is a small sample. Built with Claude Code.
