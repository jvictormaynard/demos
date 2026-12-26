# Site induction that works without signal

Live: https://jvictormaynard.github.io/demos/site-training/

A worker takes a short induction on a phone, in English or Spanish. If there is no signal, the record waits on the phone and goes out later. The gate list only says GO when every course that person needs today has arrived and is still valid.

An example with an invented site, people and course. Not client work, and not real safety training. Built with Claude Code.

## What is where

- `records.js`: the rules. Adding to the log, checking it, marking the test, expiry dates, the gate decision and the CSV. No page and no storage.
- `content.js`: courses, people, lessons and questions in both languages.
- `app.js`: the page. `sw.js` keeps it on the phone for offline use.
- `test/`: nine tests. Run `npm test` (Node 22, nothing to install).

## Decisions worth knowing

- Every record has an id made on the phone. If it is sent twice, the gate keeps one.
- A withdrawal is a new line, never an edit. An older pass that arrives late can't undo it.
- Missing a critical question fails the test, whatever the score.
- Each line holds a SHA-256 fingerprint of itself and of the line before it, so a later edit shows up.

## Limits

- There is no server. The "gate" is a second store in the same browser, so nothing here proves who the person is.
- Someone with full access to the database could rewrite the whole chain. In a real system the latest fingerprint has to be kept somewhere they can't reach, such as a daily email to the client.
- A real one also needs login, roles, backups, and clocks that don't depend on the phone.
