# From a stock sheet to a database

[Open the page](https://jvictormaynard.github.io/demos/sheet-move/)

A joinery workshop keeps its stock in a spreadsheet: one tab of items, one tab of movements. This moves it into Postgres and accounts for every number that changes on the way. The workshop and its data are invented. This is an example, not client work.

- **What code repairs by itself:** only what can be read one way, such as `12 pcs`, a space after a code, or a code in small letters.
- **What waits for a person:** `03/04/2026`, the code `PINE-4` when there is a `PINE-40` and a `PINE-45`, and the same line entered twice. These rows stay out until someone answers.
- **The check:** for every item, the database number minus the sheet number has to equal the sum of the rows listed as reasons. If the sheet holds a number its own rows can't produce, the page says so.
- **After the move:** the tables refuse unknown items, text in the number column, and taking out more than there is.

`move.js` has the rules and the schema. `make-example.js` writes the invented workbook, with the "On hand" column worked out the way the sheet's `SUMIF` would do it.

```
npm install
npm test
```

Limits: whole numbers only, and it reads CSV exports, not a live Google Sheet. Built with Claude Code.
