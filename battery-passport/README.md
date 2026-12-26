# Battery passport draft

[Open the demo](https://jvictormaynard.github.io/demos/battery-passport/)

Four invented supplier papers, one of them in German, become a draft of eleven battery passport fields. Every value keeps the sentence it came from.

- `extract.py`: asks the model once per document, then plain code decides what is accepted.
- `docs/`: the invented papers. `answers.json` holds what the model said, `result.json` what passed the checks.
- `test_extract.py`: six tests. Run them with `python -m unittest`.

The checks:

- The quote has to be in the document word for word, and a number has to be in its quote.
- 6.000 in a German paper is six thousand.
- When two papers disagree, both values stay and a person decides.
- A field nobody states stays empty.

The fields are a sample, not the legal list in Regulation (EU) 2023/1542. Made with help from Claude Code.
