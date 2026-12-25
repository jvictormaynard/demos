import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";
import { createShop } from "./shop.js";

await createServer(createShop(), { staff: process.env.TOOL_HIRE_STAFF === "1" }).connect(new StdioServerTransport());
