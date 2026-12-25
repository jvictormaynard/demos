// Streamable HTTP, one server per request, all sharing the same shop. TOOL_HIRE_TOKEN is required;
// TOOL_HIRE_STAFF_TOKEN is optional and opens the staff tool too.
import { createServer as createHttp } from "node:http";
import { createHash, timingSafeEqual } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer } from "./server.js";
import { createShop } from "./shop.js";

const token = process.env.TOOL_HIRE_TOKEN;
if (!token) { console.error("Set TOOL_HIRE_TOKEN first."); process.exit(1); }
const hash = (s) => createHash("sha256").update(s).digest();
const staffToken = process.env.TOOL_HIRE_STAFF_TOKEN;
const matches = (header = "", secret) => !!secret && timingSafeEqual(hash(header), hash(`Bearer ${secret}`));
const shop = createShop();
const reply = (res, status, message) => res.writeHead(status, { "content-type": "application/json", ...(status === 401 && { "www-authenticate": "Bearer" }) }).end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }));

const http = createHttp(async (req, res) => {
  if (new URL(req.url, "http://x").pathname !== "/mcp") return reply(res, 404, "Not found");
  const staff = matches(req.headers.authorization, staffToken);
  if (!staff && !matches(req.headers.authorization, token)) return reply(res, 401, "Missing or wrong token");
  if (req.method !== "POST") return reply(res, 405, "Use POST");
  const server = createServer(shop, { staff });
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => { transport.close(); server.close(); });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) reply(res, 500, "Something went wrong on the server");
  }
});
http.listen(Number(process.env.PORT ?? 3000), "127.0.0.1", () => console.error(`Listening on http://127.0.0.1:${http.address().port}/mcp`));
