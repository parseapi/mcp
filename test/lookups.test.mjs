import assert from 'node:assert/strict';
import { test } from 'node:test';
import { connect } from './helpers.mjs';

test('lookup grants only expose the reviewed tools, including in compact mode', async t => {
	const full = await connect(null, 'http', { mode: 'full' });
	t.after(() => full.close());
	const all = (await full.request('tools/list', {})).result.tools;
	for (const mode of ['full', 'compact']) {
		const rpc = await connect(null, 'http', { mode, access: 'lookups' });
		t.after(() => rpc.close());
		const { tools } = (await rpc.request('tools/list', {})).result;
		const allowed = new Set(tools.map(t => t.name));
		assert.equal(allowed.size, 54);
		for (const { name, annotations, inputSchema } of tools) {
			assert.equal(annotations.readOnlyHint, true, name);
			assert.equal(annotations.destructiveHint, false, name);
			assert.equal(typeof annotations.openWorldHint, 'boolean', name);
			if (name === 'address_search') assert(!('ip' in inputSchema.properties));
		}
		for (const ip of ['', ' ', 'self', 'my IP']) {
			const { result } = await rpc.call('ip', { ip });
			assert(result.isError);
			assert.match(result.content[0].text, /explicit IPv4/);
		}
		for (const [name, args] of [
			['domain', { domain: 'job' }], ['phone', { number: 'unknown' }],
			['continent_countries', { code: 'IN' }], ['continent', { code: 'DE' }],
		]) {
			const { result } = await rpc.call(name, args);
			assert(result.isError);
			assert.match(result.content[0].text, /missing or invalid value/);
		}
		const excluded = all.filter(t => !allowed.has(t.name)).map(t => t.name);
		assert.deepEqual(excluded.sort(), [
			'bulk_prepare_upload', 'bulk_preview', 'bulk_result', 'bulk_start', 'bulk_status', 'bulk_upload',
			'caller', 'card', 'carrier', 'discover', 'email_verify', 'emoji_catalog', 'hlr', 'name',
			'preflight', 'task_cancel', 'task_create', 'task_lookup', 'task_status',
		].sort());
		for (const name of [...excluded, 'lookup', 'ip_self']) {
			const { error } = await rpc.call(name, { operation: 'email_verify' });
			assert.equal(error?.message, 'Tool ' + name + ' not found');
		}
	}
});
