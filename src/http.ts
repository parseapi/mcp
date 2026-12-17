import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { usage, type Usage } from './usage.js';
import { buildServer } from './registry.js';
import { catalogMode } from './discovery.js';
import {
	PROTECTED_RESOURCE_METADATA,
	challenge,
	authServerMetadata,
	isApiKeyShape,
	resolveOAuthGrant,
} from './oauth.js';

function keyFrom(request: Request | undefined): string | null {
	if (!request) return null;
	const headerKey = request.headers.get('x-api-key');
	if (headerKey) return headerKey;
	const auth = request.headers.get('authorization');
	if (auth?.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim() || null;
	return null;
}

const mode = catalogMode(process.env.PARSEAPI_MCP_MODE);
function endpoint(access: 'full' | 'lookups') {
	return toNodeHandler(createMcpHandler(ctx => buildServer(keyFrom(ctx.requestInfo), 'http', { mode, access }), {
		onerror: () => console.error('parseapi-mcp: transport error'),
	}));
}
const full = endpoint('full');
const lookups = endpoint('lookups');
const port = Number(process.env.PORT ?? 8080);

const WELL_KNOWN_CORS = {
	'content-type': 'application/json',
	'access-control-allow-origin': '*',
	'access-control-allow-methods': 'GET, OPTIONS',
	'access-control-allow-headers': 'Content-Type',
};

function unauthorized(res: ServerResponse, limited: boolean): void {
	res
		.writeHead(401, {
			'content-type': 'application/json',
			'www-authenticate': challenge(limited),
			'access-control-allow-origin': '*',
			'access-control-expose-headers': 'WWW-Authenticate',
		})
		.end(
			JSON.stringify({
				error: 'unauthorized',
				error_description: limited ? 'Sign in via OAuth.' : 'Sign in via OAuth or send an API key in X-API-Key.',
			})
		);
}

function bearerFrom(req: IncomingMessage): string | null {
	const auth = req.headers.authorization;
	if (typeof auth !== 'string' || !auth.toLowerCase().startsWith('bearer ')) return null;
	return auth.slice(7).trim() || null;
}

// Credential gate for the MCP endpoint. API keys (X-API-Key or a key-shaped
// Bearer) pass straight through to the handler above. An OAuth bearer token
// gets exchanged for the connection's org key and rides on as X-API-Key.
// No credentials at all is a 401 with resource metadata — that header is
// what makes "Add to Cursor" open the browser sign-in.
async function gate(req: IncomingMessage, res: ServerResponse, limited: boolean): Promise<void> {
	const headerKey = req.headers['x-api-key'];
	const bearer = bearerFrom(req);
	if (headerKey || (bearer && isApiKeyShape(bearer))) {
		if (limited) return unauthorized(res, true);
		return full(req, res);
	}
	if (!bearer) return unauthorized(res, limited);
	const resource = PROTECTED_RESOURCE_METADATA.resource + (limited ? '/lookups' : '');
	let grant;
	try {
		grant = await resolveOAuthGrant(bearer, resource);
	} catch {
		res.writeHead(503, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'temporarily_unavailable' }));
		return;
	}
	if (!grant) return unauthorized(res, limited);
	req.headers['x-api-key'] = grant.key;
	if (limited || grant.access === 'lookups') {
		const event = usage.getStore();
		if (event) event.access = 'lookups';
		return lookups(req, res);
	}
	return full(req, res);
}

/** Only explicit browser navigation redirects; wildcard and MCP requests stay MCP. */
function isBrowserVisit(req: IncomingMessage, path: string | undefined): boolean {
	if (path !== '/' || (req.method !== 'GET' && req.method !== 'HEAD')) return false;
	const headers = req.headers;
	if (headers.authorization !== undefined || headers['x-api-key'] !== undefined ||
		headers['mcp-session-id'] !== undefined || headers['mcp-protocol-version'] !== undefined) return false;
	let html = false;
	for (const range of (headers.accept ?? '').split(',')) {
		const [media, ...parameters] = range.trim().toLowerCase().split(';');
		const quality = parameters.find(parameter => parameter.trim().startsWith('q='));
		const q = quality === undefined ? 1 : Number(quality.trim().slice(2));
		if (!Number.isFinite(q) || q <= 0 || q > 1) continue;
		if (media?.trim() === 'text/event-stream' || media?.trim() === 'application/json') return false;
		if (media?.trim() === 'text/html') html = true;
	}
	return html;
}

createServer((req, res) => {
	const path = (req.url ?? '/').split('?')[0];

	// Crawlers can read the policy without authenticating to the MCP transport.
	if ((req.method === 'GET' || req.method === 'HEAD') && path === '/robots.txt') {
		res.writeHead(200, {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600',
		}).end('User-agent: *\nDisallow: /\n');
		return;
	}

	// Keep setup content on the existing website; MCP clients retain this URL.
	if (isBrowserVisit(req, path)) {
		res.writeHead(302, {
			location: 'https://parseapi.com/mcp',
			'cache-control': 'no-store',
			vary: 'Accept',
		}).end();
		return;
	}

	if (req.method === 'GET' && path === '/health') {
		res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
		return;
	}

	const lookupMetadata = path === '/.well-known/oauth-protected-resource/lookups';
	if (lookupMetadata || path === '/.well-known/oauth-protected-resource') {
		if (req.method === 'OPTIONS') {
			res.writeHead(204, WELL_KNOWN_CORS).end();
			return;
		}
		res.writeHead(200, WELL_KNOWN_CORS).end(JSON.stringify(lookupMetadata
			? { ...PROTECTED_RESOURCE_METADATA, resource: PROTECTED_RESOURCE_METADATA.resource + '/lookups' }
			: PROTECTED_RESOURCE_METADATA));
		return;
	}

	if (
		path === '/.well-known/oauth-authorization-server' ||
		path === '/.well-known/openid-configuration'
	) {
		if (req.method === 'OPTIONS') {
			res.writeHead(204, WELL_KNOWN_CORS).end();
			return;
		}
		void authServerMetadata().then((body) => {
			if (body) res.writeHead(200, WELL_KNOWN_CORS).end(body);
			else res.writeHead(503, WELL_KNOWN_CORS).end(JSON.stringify({ error: 'unavailable' }));
		});
		return;
	}

	// Preflights carry no credentials by design — never 401 them.
	if (req.method === 'OPTIONS') {
		void full(req, res);
		return;
	}

	const limited = path === '/lookups' || path === '/lookups/';
	const event: Usage = { access: limited ? 'lookups' : 'full' };
	if (req.method === 'POST') {
		const start = performance.now();
		res.once('close', () => {
			console.info(JSON.stringify({
				event: 'mcp_request', access: event.access,
				tool: event.tool ?? null, status: res.statusCode,
				outcome: !res.writableFinished ? 'aborted' : event.failed || res.statusCode >= 400 ? 'error' : event.tool ? 'ok' : 'unclassified',
				duration_ms: Math.round(performance.now() - start),
			}));
		});
	}
	void usage.run(event, () => gate(req, res, limited)).catch(() => {
		console.error('parseapi-mcp gate: request failed');
		if (!res.headersSent) {
			res.writeHead(500, { 'content-type': 'application/json' }).end(
				JSON.stringify({ error: 'server_error' })
			);
		}
	});
}).listen(port, () => {
	console.error(`parseapi-mcp listening on :${port}`);
});
