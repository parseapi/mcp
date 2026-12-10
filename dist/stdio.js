#!/usr/bin/env node
import {
  buildServer,
  catalogMode
} from "./chunk-FKFFL65W.js";

// src/stdio.ts
import { serveStdio } from "@modelcontextprotocol/server/stdio";
var key = process.env.PARSEAPI_KEY ?? null;
if (!key) {
  console.error(
    "parseapi-mcp: PARSEAPI_KEY is not set. Tools are listed but calls return invalid_api_key. Get a free key at https://parseapi.com"
  );
}
var mode = catalogMode(process.env.PARSEAPI_MCP_MODE);
serveStdio(() => buildServer(key, "stdio", { mode }));
