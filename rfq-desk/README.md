# Parts quote desk

A customer's request for engine parts becomes a quote a person can check and send. [Open it](https://jvictormaynard.github.io/demos/rfq-desk/).

- Reads part number, quantity, accepted condition and date from the e-mail
- Checks stock first and suggests a price from past sales, never below the margin rule
- Sends what is missing to three channels, without the customer's name
- Refuses offers with no release certificate, the wrong condition or a late date, and says why
- Fills in the quote. Replacement part numbers and the final send need a person

The rules are in [rfq.mjs](rfq.mjs), separate from the page.

```
node --test     # 11 tests, nothing to install
```

Needs Node 22. The company, parts, suppliers and prices are invented, and nothing is really sent. This version reads the e-mail with fixed patterns, no language model. Built with Claude Code.
