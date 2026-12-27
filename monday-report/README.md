# Monday report

[Open the demo](https://jvictormaynard.github.io/demos/monday-report/)

A sales report usually built by hand on Monday morning: what the CRM says was sold, what the shop has as orders and what was paid. Every difference comes with its reason and, when there is one, a fix to approve.

- `data.mjs`: the invented deals, orders and payments.
- `report.mjs`: the comparison and the approved changes.
- `report.test.mjs`: twelve tests. Run them with `node --test` (Node 22).

What the rules hold to:

- Building the report changes nothing. The CRM changes only with an approved line.
- An e-mail links an order to a deal only when it points to one deal. With two, a person decides.
- When two reps registered the same order, the page offers both removals and picks neither.
- Approving the same change twice gives the same result.

Sample made with help from Claude Code. It has no language model and isn't connected to a Salesforce, Shopify or bank account.
