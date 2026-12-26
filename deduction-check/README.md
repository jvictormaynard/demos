# Deduction check

[Open the demo](https://jvictormaynard.github.io/demos/deduction-check/)

A food maker's distributor pays short and lists eight reasons. Each deduction is compared with the invoice, the signed delivery and the agreement, and the page drafts the letter for whatever isn't owed.

- `data.mjs`: the invented payment, invoices, deliveries and agreement.
- `check.mjs`: the rules and the letter.
- `check.test.mjs`: eight tests. Run them with `node --test` (Node 22).

What the rules hold to:

- The payment has to add up: invoices minus deductions equals the money received.
- A deduction can be partly right. Only the difference goes in the letter.
- With no document, the amount stays open and the letter asks for proof. It doesn't claim anything.
- The same promotion can't be taken twice for one invoice.

Sample made with help from Claude Code. It has no language model and isn't connected to any distributor portal.
