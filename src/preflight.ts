import { observe } from './usage.js';
import type { McpServer } from '@modelcontextprotocol/server';
import type { parseAPI } from '@parseapi/sdk';
import * as z from 'zod';
import { noKeyResult, ok, toErrorResult } from './errors.js';
import type { Transport } from './registry.js';

export const agentOperation = z.enum(['email', 'email_verify', 'domain', 'dns', 'mx', 'country', 'carrier', 'caller', 'hlr', 'ip', 'phone', 'postal']);

export const preflightTaskSchema = z.strictObject({
	operations: z.array(z.strictObject({
		operation: agentOperation,
		count: z.number().int().min(1).max(100000),
	})).min(1).max(20).refine(items => items.reduce((sum, item) => sum + item.count, 0) <= 100000, {
		message: 'The task can contain at most 100000 total lookups.',
	}),
	budget_usd: z.string().regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/).optional()
		.describe('Optional USD budget as a decimal string, e.g. 2.50. Advisory, never an enforced cap.'),
});

export function registerPreflight(server: McpServer, client: ReturnType<typeof parseAPI> | null, transport: Transport): void {
	server.registerTool('preflight', {
		title: 'Estimate Cost',
		description: 'Estimate whether your secret key permits a proposed task, its advisory capacity and additional USD charges under accepted terms. Supply operation counts without lookup inputs. Use email for basic checks and email_verify for metered mailbox verification. Uses default SDK retries: up to three attempts per ordinary lookup and one per metered lookup. Authenticated metadata request, no lookup units or paid checks. Reserves no units or money and does not enforce a budget. Check permitted, cost.status, capacity and budget before lookup.',
		inputSchema: preflightTaskSchema,
		annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
	}, observe('preflight', async (args, context) => {
		if (!client) return noKeyResult(transport);
		try {
			const data = await client.preflight(args, { signal: context.mcpReq.signal });
			return { ...ok(data), structuredContent: data as unknown as Record<string, unknown> };
		} catch (error) {
			return toErrorResult(error);
		}
	}));
}
