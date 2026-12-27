# Ad budget desk

An agent looks after a few ad campaigns: it writes the plan from a client's brief, reads the results every morning and moves money between campaigns. Code decides how far it can go. [See two weeks of it](https://jvictormaynard.github.io/demos/ad-budget/).

The shop, the customers and the ad platform are invented. It has never been connected to Meta or Google Ads.

    npm ci
    npm test                  # 18 tests, no model needed
    node example/record.ts    # fourteen days with a real model, through the Claude Code command line

Needs Node 22.18 or newer. There are no other libraries at run time.

## How it works

- `src/platform.ts` is what the desk needs from an ad platform (create, change, list, results), and an invented platform with the same four calls.
- `src/desk.ts` holds the rules. The model answers in JSON, and code decides whether each move is made, refused or left waiting for a person. Everything goes in a SQLite log with the reason.

A move is refused when the whole run, or one busy day, would not fit the budget. It waits for a person when it is bigger than 20%, when it would start a campaign, or when its reason has a number that isn't in the results. The budget is checked again when the person says yes.

## What to know before using it

- The number check compares digits. It does not know whether the sentence around them is true. When the model works out an average by itself, that waits for a person too.
- The invented platform goes up to 25% over the daily budget on a busy day. Set `OVER` to what your platform really does.
- The recorded run is one run. Another one will make other choices.
