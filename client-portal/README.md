# Client portal

A studio sends drafts to its clients. Each client approves a draft or asks for a change, and only ever sees their own work.

[Try to break the rules](https://jvictormaynard.github.io/demos/client-portal/) in the browser, or run the app:

```
npm install
npm run dev
npm test
```

Needs Node 22. There's no database to install: it uses [PGlite](https://pglite.dev), which is Postgres compiled to WebAssembly, and keeps its files in `.data`.

![The studio's view: a client asked for a change and the next version is ready to send](shots/studio.webp)

## How it keeps clients apart

The rules are in [db/schema.sql](db/schema.sql), as row-level security. The query that lists drafts has no filter by company, on purpose: if someone forgets one in a new page, the database still returns only that person's rows.

- **Two people answer at once.** A draft can hold one answer. The second person is told a colleague already replied.
- **A tab left open.** Only the newest version can be answered, so nobody approves old text by accident.
- **History.** The app can add drafts and answers, and can't change or delete them.
- **The cookie.** It's signed. Changing the number in it logs you out.

Twelve tests cover these. They run on every push.

## What it isn't

A sample with invented companies, not a client's product. You pick a person instead of logging in, so a real one needs proper login, e-mail notices and file uploads. PGlite handles one connection at a time, which is fine for trying it out. For real use, point the same schema at a Postgres server and connect with a login that can only switch to the `portal` role.

Built with Next.js, React and TypeScript, using Claude Code.
