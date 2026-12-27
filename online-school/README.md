# Online school

One course of an invented online college: payments, attendance, certificates and who can see what. [Open it](https://jvictormaynard.github.io/demos/online-school/).

- A payment notice that arrives twice is recorded once
- Half the fee opens the first four lessons, the full fee opens the rest
- Attendance counts minutes in class. Two devices at the same time count once
- The teacher can excuse a lesson, with a reason
- A certificate needs the fee, six lessons and the final task, and gets one number
- The teacher never receives payment data, and a student only receives their own record

The rules are in [school.mjs](school.mjs), separate from the page.

```
node --test     # 11 tests, nothing to install
```

Needs Node 22. The college, the students and the amounts are invented. It runs in the browser: there is no login, database or payment company behind it, and nothing is saved. Built with Claude Code.
