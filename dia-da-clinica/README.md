# O dia da clínica

A small internal tool for the front desk of an invented children's dental clinic, in Portuguese. [Open it](https://jvictormaynard.github.io/demos/dia-da-clinica/).

- **Before each visit** it shows what is still missing: a signature, a weight that is too old for the anaesthetic, allergies to confirm, a quote to approve. A visit can't be closed while something that blocks it is missing.
- **Who to call** lists children who should come back and have nothing booked: a plan left half done, a missed visit, a check-up that is overdue. Brothers and sisters go in one call.

It is plain rules, no AI. The rules live in [`src/regras.ts`](src/regras.ts), with no screen and no database, and the page and the tests use that same file. The time limits are examples: a clinic sets its own.

Everything in it is invented. Changes stay in the page and are gone when you reload. A real one would need logins, a database and an agreed place for children's health data.

```
npm ci
npm test        # 19 tests
npm run build   # writes js/
```
