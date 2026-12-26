# Who can read your Supabase tables?

Paste a Supabase schema and get a list, in plain words, of what a stranger or any signed-in user can reach. [Open it](https://jvictormaynard.github.io/demos/supabase-check/): the page starts with an example that has seven mistakes.

The schema is loaded into an empty Postgres in the browser ([PGlite](https://pglite.dev)), and the questions go to Postgres, not to the text of the file. Nothing is uploaded.

## What it finds

- Tables without row level security, including the ones that have policies nobody turned on
- Policies that let every signed-in user through, like `auth.uid() is not null`
- Updates where a user can give their row to someone else
- Users who can edit their own `role`, `plan` or `credits`
- Policies that trust `user_metadata`, which users can edit
- Views that skip the rules of the tables behind them
- Functions with full access that never ask who is calling

Each one comes with the SQL to close it, or the question a person has to answer first.

## What it doesn't see

App code, edge functions, keys left in the web page and the data itself. An empty list isn't a promise that the app is safe. Policies that compare something odd with `auth.uid()` need a person to read them. Supabase's own Security Advisor finds some of the same things from inside the project; this one works from a file, without access to the project.

## Run it

```
npm install
npm test
```

Needs Node 22. Nine tests: the example, its fixes run back through the check, a clean schema that must stay silent, and schemas that load in the wrong order.

The rules are in [check.js](check.js). The example app is invented. Built with Claude Code.
