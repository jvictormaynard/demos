# Arrivals check

[Open the page](https://jvictormaynard.github.io/demos/arrivals-check/)

A company rents out six holiday villas. Bookings come from the channel manager, money from the payment provider, ID details from a guest form and transfers from the team's calendar. Every morning this check reads the four and lists where they disagree: a villa sold twice, too little time to clean, a balance or ID details missing, a driver who comes before the flight lands, a refund nobody sent.

Each item shows the records it came from and a message to approve. For a double booking it only offers a villa that is free for those nights and big enough.

- `data.mjs`: invented villas, guests and records
- `check.mjs`: the rules
- `check.test.mjs`: nine tests, `node --test`

Limits: the rules are fixed code, with no language model, no real connection to a channel manager or payment provider, and nothing is sent. Built with Claude Code.
