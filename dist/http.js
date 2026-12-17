#!/usr/bin/env node
import {
  buildServer,
  catalogMode,
  usage
} from "./chunk-GYC2U7C3.js";

// src/http.ts
import { createServer } from "http";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { toNodeHandler } from "@modelcontextprotocol/node";

// src/oauth.ts
var WEB_URL = (process.env.WEB_URL ?? "https://parseapi.com").replace(/\/$/, "");
var SELF_URL = (process.env.SELF_URL ?? "https://mcp.parseapi.com").replace(/\/$/, "");
var pending = /* @__PURE__ */ new Map();
function isApiKeyShape(value) {
  return value.startsWith("parse_") || /^[0-9a-f]{32}$/.test(value);
}
async function resolveGrant(token, resource) {
  const res = await fetch(`${WEB_URL}/api/internal/mcp/resolve`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-parse-web-internal": process.env.WEB_INTERNAL_TOKEN ?? ""
    },
    body: JSON.stringify({ token, resource }),
    signal: AbortSignal.timeout(3e3)
  });
  if (res.status === 403) return null;
  if (res.status === 401 && (await res.json()).error === "invalid_token") return null;
  if (!res.ok) throw new Error("Authorization service unavailable");
  const grant = await res.json();
  if (grant.access !== "lookups" && grant.access !== "full" || grant.resource !== resource || typeof grant.key !== "string" || !grant.key || !Number.isFinite(grant.expires_at)) throw new Error("Invalid authorization response");
  return grant;
}
async function resolveOAuthGrant(token, resource) {
  if (token.length > 128) return null;
  const id = resource + "\n" + token;
  let request = pending.get(id);
  if (!request) {
    request = resolveGrant(token, resource).finally(() => pending.delete(id));
    pending.set(id, request);
  }
  const grant = await request;
  return grant && grant.expires_at > Date.now() ? grant : null;
}
var PROTECTED_RESOURCE_METADATA = {
  resource: SELF_URL,
  authorization_servers: [WEB_URL],
  bearer_methods_supported: ["header"],
  scopes_supported: ["openid", "profile", "email", "offline_access"]
};
function challenge(limited) {
  return 'Bearer resource_metadata="' + SELF_URL + "/.well-known/oauth-protected-resource" + (limited ? "/lookups" : "") + '"';
}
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
function endpoint(access) {
  return toNodeHandler(createMcpHandler((ctx) => buildServer(keyFrom(ctx.requestInfo), "http", { mode, access }), {
    onerror: () => console.error("parseapi-mcp: transport error")
  }));
}
var full = endpoint("full");
var lookups = endpoint("lookups");
var port = Number(process.env.PORT ?? 8080);
var WELL_KNOWN_CORS = {
  "content-type": "application/json",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Content-Type"
};
function unauthorized(res, limited) {
  res.writeHead(401, {
    "content-type": "application/json",
    "www-authenticate": challenge(limited),
    "access-control-allow-origin": "*",
    "access-control-expose-headers": "WWW-Authenticate"
  }).end(
    JSON.stringify({
      error: "unauthorized",
      error_description: limited ? "Sign in via OAuth." : "Sign in via OAuth or send an API key in X-API-Key."
    })
  );
}
function bearerFrom(req) {
  const auth = req.headers.authorization;
  if (typeof auth !== "string" || !auth.toLowerCase().startsWith("bearer ")) return null;
  return auth.slice(7).trim() || null;
}
async function gate(req, res, limited) {
  const headerKey = req.headers["x-api-key"];
  const bearer = bearerFrom(req);
  if (headerKey || bearer && isApiKeyShape(bearer)) {
    if (limited) return unauthorized(res, true);
    return full(req, res);
  }
  if (!bearer) return unauthorized(res, limited);
  const resource = PROTECTED_RESOURCE_METADATA.resource + (limited ? "/lookups" : "");
  let grant;
  try {
    grant = await resolveOAuthGrant(bearer, resource);
  } catch {
    res.writeHead(503, { "content-type": "application/json" }).end(JSON.stringify({ error: "temporarily_unavailable" }));
    return;
  }
  if (!grant) return unauthorized(res, limited);
  req.headers["x-api-key"] = grant.key;
  if (limited || grant.access === "lookups") {
    const event = usage.getStore();
    if (event) event.access = "lookups";
    return lookups(req, res);
  }
  return full(req, res);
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
  const lookupMetadata = path === "/.well-known/oauth-protected-resource/lookups";
  if (lookupMetadata || path === "/.well-known/oauth-protected-resource") {
    if (req.method === "OPTIONS") {
      res.writeHead(204, WELL_KNOWN_CORS).end();
      return;
    }
    res.writeHead(200, WELL_KNOWN_CORS).end(JSON.stringify(lookupMetadata ? { ...PROTECTED_RESOURCE_METADATA, resource: PROTECTED_RESOURCE_METADATA.resource + "/lookups" } : PROTECTED_RESOURCE_METADATA));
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
    void full(req, res);
    return;
  }
  const limited = path === "/lookups" || path === "/lookups/";
  const event = { access: limited ? "lookups" : "full" };
  if (req.method === "POST") {
    const start = performance.now();
    res.once("close", () => {
      console.info(JSON.stringify({
        event: "mcp_request",
        access: event.access,
        tool: event.tool ?? null,
        status: res.statusCode,
        outcome: !res.writableFinished ? "aborted" : event.failed || res.statusCode >= 400 ? "error" : event.tool ? "ok" : "unclassified",
        duration_ms: Math.round(performance.now() - start)
      }));
    });
  }
  void usage.run(event, () => gate(req, res, limited)).catch(() => {
    console.error("parseapi-mcp gate: request failed");
    if (!res.headersSent) {
      res.writeHead(500, { "content-type": "application/json" }).end(
        JSON.stringify({ error: "server_error" })
      );
    }
  });
}).listen(port, () => {
  console.error(`parseapi-mcp listening on :${port}`);
});
