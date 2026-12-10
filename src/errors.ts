import { ParseAPIError, type CityAmbiguityCandidate } from '@parseapi/sdk';

export interface ToolResult {
	content: { type: 'text'; text: string }[];
	isError?: boolean;
	[key: string]: unknown;
}

export function ok(data: unknown): ToolResult {
	return { content: [{ type: 'text', text: JSON.stringify(data) }] };
}

function errorJson(body: {
	code: string; message: string; docs: string | null; request_id: string | null;
	retry_after?: string; candidates?: CityAmbiguityCandidate[]; matches?: unknown[]; countries?: string[];
}): ToolResult {
	return {
		isError: true,
		content: [{ type: 'text', text: JSON.stringify(body) }],
	};
}

/** Preserve the edge error plus Retry-After when supplied. Agents branch on `code`. */
export function toErrorResult(err: unknown): ToolResult {
	if (err instanceof ParseAPIError) {
		const matches = err.status === 409 && ['ambiguous_city', 'ambiguous_company', 'ambiguous_state', 'ambiguous_county', 'ambiguous_emoji'].includes(err.code)
			&& 'matches' in err && Array.isArray(err.matches) ? err.matches : undefined;
		return errorJson({
			code: err.code, message: err.message, docs: err.docs, request_id: err.requestId,
			retry_after: err.retryAfter ?? undefined,
			candidates: !matches && err.status === 409 && err.code === 'ambiguous_city' ? err.candidates : undefined,
			matches,
			countries: err.status === 409 && err.code === 'ambiguous_postal' && 'countries' in err && Array.isArray(err.countries)
				? err.countries : undefined,
		});
	}
	const message = err instanceof Error ? err.message : String(err);
	return errorJson({ code: 'network_error', message, docs: null, request_id: null });
}

/** The funnel: keyless agents can list tools, calls point at signup. */
export function noKeyResult(transport: 'stdio' | 'http'): ToolResult {
	const where =
		transport === 'stdio'
			? 'set it as the PARSEAPI_KEY environment variable for this MCP server'
			: 'send it in the X-API-Key header';
	return errorJson({
		code: 'invalid_api_key', message: `No API key. Get a free key at https://parseapi.com and ${where}.`,
		docs: 'https://parseapi.com/docs#invalid_api_key', request_id: null,
	});
}
