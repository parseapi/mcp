#!/usr/bin/env node
import {
  buildServer,
  catalogMode
} from "./chunk-FKFFL65W.js";

// src/http.ts
import { createServer } from "http";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { toNodeHandler } from "@modelcontextprotocol/node";

// src/oauth.ts
var WEB_URL = (process.env.WEB_URL ?? "https://parseapi.com").replace(/\/$/, "");
var SELF_URL = (process.env.SELF_URL ?? "https://mcp.parseapi.com").replace(/\/$/, "");
var KEY_TTL_MS = 10 * 60 * 1e3;
var MISS_TTL_MS = 60 * 1e3;
var cache = /* @__PURE__ */ new Map();
function isApiKeyShape(value) {
  return value.startsWith("parse_") || /^[0-9a-f]{32}$/.test(value);
}
async function resolveOAuthKey(token) {
  const hit = cache.get(token);
  if (hit && hit.expires > Date.now()) return hit.key;
  if (cache.size > 5e3) {
    const now = Date.now();
    for (const [k, v] of cache) if (v.expires <= now) cache.delete(k);
  }
  try {
    const res = await fetch(`${WEB_URL}/api/internal/mcp/resolve`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-parse-web-internal": process.env.WEB_INTERNAL_TOKEN ?? ""
      },
      body: JSON.stringify({ token }),
      signal: AbortSignal.timeout(3e3)
    });
    if (res.ok) {
      const data = await res.json();
      if (typeof data.key === "string" && data.key) {
        const ttl = Math.min(KEY_TTL_MS, Math.max(3e4, (data.expires_in ?? 600) * 1e3));
        cache.set(token, { key: data.key, expires: Date.now() + ttl });
        return data.key;
      }
    }
    if (res.status === 401 || res.status === 403 || res.status === 404) {
      cache.set(token, { key: null, expires: Date.now() + MISS_TTL_MS });
    }
    return null;
  } catch {
    return null;
  }
}
var PROTECTED_RESOURCE_METADATA = {
  resource: SELF_URL,
  authorization_servers: [WEB_URL],
  bearer_methods_supported: ["header"],
  scopes_supported: ["openid", "profile", "email", "offline_access"]
};
var WWW_AUTHENTICATE = `Bearer resource_metadata="${SELF_URL}/.well-known/oauth-protected-resource"`;
var asMetadata = null;
async function authServerMetadata() {
  if (asMetadata && asMetadata.expires > Date.now()) return asMetadata.body;
  try {
    const res = await fetch(`${WEB_URL}/.well-known/oauth-authorization-server`, {
      signal: AbortSignal.timeout(3e3)
    });
    if (!res.ok) return null;
    const body = await res.text();
    asMetadata = { body, expires: Date.now() + 5 * 60 * 1e3 };
    return body;
  } catch {
    return asMetadata?.body ?? null;
  }
}

// src/http.ts
function keyFrom(request) {
  if (!request) return null;
  const headerKey = request.headers.get("x-api-key");
  if (headerKey) return headerKey;
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim() || null;
  return null;
}
var mode = catalogMode(process.env.PARSEAPI_MCP_MODE);
var handler = createMcpHandler((ctx) => buildServer(keyFrom(ctx.requestInfo), "http", { mode }), {
  onerror: (err) => console.error("parseapi-mcp:", err.message)
});
var nodeHandler = toNodeHandler(handler);
var port = Number(process.env.PORT ?? 8080);
var WELL_KNOWN_CORS = {
  "content-type": "application/json",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Content-Type"
};
function unauthorized(res) {
  res.writeHead(401, {
    "content-type": "application/json",
    "www-authenticate": WWW_AUTHENTICATE,
    "access-control-allow-origin": "*",
    "access-control-expose-headers": "WWW-Authenticate"
  }).end(
    JSON.stringify({
      error: "unauthorized",
      error_description: "Sign in via OAuth or send an API key in X-API-Key."
    })
  );
}
function bearerFrom(req) {
  const auth = req.headers.authorization;
  if (typeof auth !== "string" || !auth.toLowerCase().startsWith("bearer ")) return null;
  return auth.slice(7).trim() || null;
}
async function gate(req, res) {
  const headerKey = req.headers["x-api-key"];
  if (typeof headerKey === "string" && headerKey) {
    return nodeHandler(req, res);
  }
  const bearer = bearerFrom(req);
  if (!bearer) {
    unauthorized(res);
    return;
  }
  if (isApiKeyShape(bearer)) {
    return nodeHandler(req, res);
  }
  const key = await resolveOAuthKey(bearer);
  if (!key) {
    unauthorized(res);
    return;
  }
  req.headers["x-api-key"] = key;
  return nodeHandler(req, res);
}
function isBrowserVisit(req, path) {
  if (path !== "/" || req.method !== "GET" && req.method !== "HEAD") return false;
  const headers = req.headers;
  if (headers.authorization !== void 0 || headers["x-api-key"] !== void 0 || headers["mcp-session-id"] !== void 0 || headers["mcp-protocol-version"] !== void 0) return false;
  let html = false;
  for (const range of (headers.accept ?? "").split(",")) {
    const [media, ...parameters] = range.trim().toLowerCase().split(";");
    const quality = parameters.find((parameter) => parameter.trim().startsWith("q="));
    const q = quality === void 0 ? 1 : Number(quality.trim().slice(2));
    if (!Number.isFinite(q) || q <= 0 || q > 1) continue;
    if (media?.trim() === "text/event-stream" || media?.trim() === "application/json") return false;
    if (media?.trim() === "text/html") html = true;
  }
  return html;
}
createServer((req, res) => {
  const path = (req.url ?? "/").split("?")[0];
  if ((req.method === "GET" || req.method === "HEAD") && path === "/robots.txt") {
    res.writeHead(200, {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600"
    }).end("User-agent: *\nDisallow: /\n");
    return;
  }
  if (isBrowserVisit(req, path)) {
    res.writeHead(302, {
      location: "https://parseapi.com/mcp",
      "cache-control": "no-store",
      vary: "Accept"
    }).end();
    return;
  }
  if (req.method === "GET" && path === "/health") {
    res.writeHead(200, { "content-type": "text/plain" }).end("ok");
    return;
  }
  if (path === "/.well-known/oauth-protected-resource") {
    if (req.method === "OPTIONS") {
      res.writeHead(204, WELL_KNOWN_CORS).end();
      return;
    }
    res.writeHead(200, WELL_KNOWN_CORS).end(JSON.stringify(PROTECTED_RESOURCE_METADATA));
    return;
  }
  if (path === "/.well-known/oauth-authorization-server" || path === "/.well-known/openid-configuration") {
    if (req.method === "OPTIONS") {
      res.writeHead(204, WELL_KNOWN_CORS).end();
      return;
    }
    void authServerMetadata().then((body) => {
      if (body) res.writeHead(200, WELL_KNOWN_CORS).end(body);
      else res.writeHead(503, WELL_KNOWN_CORS).end(JSON.stringify({ error: "unavailable" }));
    });
    return;
  }
  if (req.method === "OPTIONS") {
    void nodeHandler(req, res);
    return;
  }
  void gate(req, res).catch((err) => {
    console.error("parseapi-mcp gate:", err instanceof Error ? err.message : err);
    if (!res.headersSent) {
      res.writeHead(500, { "content-type": "application/json" }).end(
        JSON.stringify({ error: "server_error" })
      );
    }
  });
}).listen(port, () => {
  console.error(`parseapi-mcp listening on :${port}`);
});
