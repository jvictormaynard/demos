# Tool hire MCP server

An example [MCP](https://modelcontextprotocol.io) server for an invented tool hire shop. An assistant can check what is free, quote, prepare a booking and confirm it after the customer says yes.

Try it in the browser: https://jvictormaynard.github.io/demos/mcp-tool-hire/

| File | What it does |
| --- | --- |
| `shop.js` | Stock, prices and bookings, in memory. Knows nothing about MCP |
| `server.js` | The MCP tools and their descriptions |
| `stdio.js` | Runs it for a desktop assistant |
| `http.js` | Runs it over Streamable HTTP, behind a fixed token |
| `server.test.js` | Twelve tests, over memory, stdio and HTTP |
| `page.js` | Runs the same server inside the demo page |

```
npm install
npm test
claude mcp add tool-hire -- node "$PWD/stdio.js"
```

Over HTTP: `TOOL_HIRE_TOKEN=something npm run http`, then send `Authorization: Bearer something` to `http://127.0.0.1:3000/mcp`.

The staff tool `late_returns` shows customers' names, so it is off by default. Turn it on with `TOOL_HIRE_STAFF=1` (stdio) or with a second token in `TOOL_HIRE_STAFF_TOKEN` (HTTP).

Not included: sign-in with OAuth, a database, rate limits. Bookings are lost when the server stops.

Built with AI coding tools.
