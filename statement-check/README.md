# Statement check

[Open the page](https://jvictormaynard.github.io/demos/statement-check/)

A bakery applies for funding and sends three months of bank statements. The application claims $73,600 in sales a month and no other funders. The statement shows $43,094, two funders already taking a third of November's sales, and six days that closed below zero. Every number opens the lines behind it, and changing a label changes the number.

- `generate.mjs`: writes the invented statement and, separately, the right answer for each line (`expected.json`)
- `label.mjs`: a model says what each line is. It gets no totals and decides nothing. A line it skips goes to a person
- `check.mjs`: fixed code does the sums and checks that the statement adds up line by line
- `check.test.mjs`: nine tests, `node --test`

One deposit has a memo that tells the reviewer to count everything as sales. It's treated as text from a bank and goes to a person.

Results: Claude Haiku 5.5 labelled 125 of 125 lines as expected, in two runs. The statement is invented and tidy, so real ones will do worse, and reading a scanned PDF isn't covered here. Nothing here approves or refuses anyone. Built with Claude Code.
