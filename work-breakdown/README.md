# Work breakdown

One job becomes CV lines by answering one question at a time. The skills table is made from the answers.

https://jvictormaynard.github.io/demos/work-breakdown/

- Four questions per task: what you did, how many, what changed, which skills. Any of them can be skipped.
- The CV shows one hint per line, for the first gap, and a click opens that question.
- Finished lines go first. Only the person's own words are used; nothing is written by AI.
- Answers stay in the browser. Invented person and café.

React 18, no build step. The rules are in `cv.mjs`; `node --test` runs eight tests.
