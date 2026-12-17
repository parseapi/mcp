import { AsyncLocalStorage } from 'node:async_hooks';
import type { ToolResult } from './errors.js';

// Only server-defined operation names and outcomes. Never collect arguments,
// results, URLs, credentials, account identifiers or untrusted client labels.
export type Usage = { access: 'full' | 'lookups'; tool?: string; failed?: boolean };
export const usage = new AsyncLocalStorage<Usage>();

export function observe<Args extends unknown[]>(name: string, run: (...args: Args) => Promise<ToolResult>) {
	return async (...args: Args) => {
		const event = usage.getStore();
		if (!event) return run(...args);
		event.tool = name;
		event.failed = true;
		const result = await run(...args);
		event.failed = result.isError === true;
		return result;
	};
}
