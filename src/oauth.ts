// Recheck the current grant on every request, sharing only concurrent work.
const WEB_URL = (process.env.WEB_URL ?? 'https://parseapi.com').replace(/\/$/, '');
const SELF_URL = (process.env.SELF_URL ?? 'https://mcp.parseapi.com').replace(/\/$/, '');

type Grant = { access: 'full' | 'lookups'; key: string; expires_at: number; resource: string };
const pending = new Map<string, Promise<Grant | null>>();

/** parse_ / parse_public_ mint, or a legacy 32-hex key. Anything else on a Bearer is an OAuth token. */
export function isApiKeyShape(value: string): boolean {
	return value.startsWith('parse_') || /^[0-9a-f]{32}$/.test(value);
}

async function resolveGrant(token: string, resource: string): Promise<Grant | null> {
	const res = await fetch(`${WEB_URL}/api/internal/mcp/resolve`, {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			'x-parse-web-internal': process.env.WEB_INTERNAL_TOKEN ?? '',
		},
		body: JSON.stringify({ token, resource }),
		signal: AbortSignal.timeout(3000),
	});
	if (res.status === 403) return null;
	if (res.status === 401 && (await res.json()).error === 'invalid_token') return null;
	if (!res.ok) throw new Error('Authorization service unavailable');
	const grant = await res.json() as Grant;
	if ((grant.access !== 'lookups' && grant.access !== 'full') || grant.resource !== resource || typeof grant.key !== 'string' || !grant.key ||
		!Number.isFinite(grant.expires_at)) throw new Error('Invalid authorization response');
	return grant;
}

export async function resolveOAuthGrant(token: string, resource: string): Promise<Grant | null> {
	if (token.length > 128) return null;
	const id = resource + '\n' + token;
	let request = pending.get(id);
	if (!request) {
		request = resolveGrant(token, resource).finally(() => pending.delete(id));
		pending.set(id, request);
	}
	const grant = await request;
	return grant && grant.expires_at > Date.now() ? grant : null;
}

/** RFC 9728 — tells clients where to sign in. */
export const PROTECTED_RESOURCE_METADATA = {
	resource: SELF_URL,
	authorization_servers: [WEB_URL],
	bearer_methods_supported: ['header'],
	scopes_supported: ['openid', 'profile', 'email', 'offline_access'],
} as const;

export function challenge(limited: boolean): string {
	return 'Bearer resource_metadata="' + SELF_URL + '/.well-known/oauth-protected-resource' + (limited ? '/lookups' : '') + '"';
}

// Pre-2025-06 clients look for authorization-server metadata on the MCP
// origin itself instead of following resource metadata. Mirror the web's
// document for them, cached briefly.
let asMetadata: { body: string; expires: number } | null = null;

export async function authServerMetadata(): Promise<string | null> {
	if (asMetadata && asMetadata.expires > Date.now()) return asMetadata.body;
	try {
		const res = await fetch(`${WEB_URL}/.well-known/oauth-authorization-server`, {
			signal: AbortSignal.timeout(3000),
		});
		if (!res.ok) return null;
		const body = await res.text();
		asMetadata = { body, expires: Date.now() + 5 * 60 * 1000 };
		return body;
	} catch {
		return asMetadata?.body ?? null;
	}
}
