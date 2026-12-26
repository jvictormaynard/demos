# Solar readings

[Open the demo](https://jvictormaynard.github.io/demos/solar-readings/)

Six invented homes and two invented inverter makers over one day. Each maker sends the same facts in its own shape, and the page works out which homes need somebody.

- `readings.mjs`: one adapter per maker, then one set of rules. Each value keeps the name of the field it came from.
- `day.mjs`: the invented day, as each maker would send it.
- `readings.test.mjs`: seven tests. Run them with `node --test` (Node 22).

What the rules hold to:

- Silence is not a fault. If a home goes quiet without reporting one, the page says contact was lost.
- A value the maker didn't send stays unknown. It never turns into zero.
- If a maker stops answering for everybody, that is one problem to follow up, not a call for each home.
- Local time with no zone on it is read as Irish time, so readings aren't an hour out in summer.

Sample made with help from Claude Code. It doesn't connect to any real equipment.
