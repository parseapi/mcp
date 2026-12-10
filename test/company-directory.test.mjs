import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { connect, body, publicSurface } from './helpers.mjs';

const id = 'co_xw3f22es6cjq';
const profile = { id, name: 'Cloudflare, Inc.', country: 'US', website: null, listings: [], address: null };
const response = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Retry-After': '0' } });
async function setup(t, { mode = 'full', transport = 'http', fetch } = {}) {
	const calls = [];
	t.mock.method(globalThis, 'fetch', async (input, init) => { const call = { url: new URL(String(input)), init }; calls.push(call); return fetch ? fetch(call) : response(profile); });
	const rpc = await connect('fixture', transport, { mode }); t.after(() => rpc.close()); return { rpc, calls };
}

test('directory operations are discoverable without language or invented policies', async t => {
	const { rpc, calls } = await setup(t, { mode: 'compact' });
	const rows = [];
	for (const operation of ['company_id', 'company_search']) {
		const item = body(await rpc.call('discover', { operation })).operations[0];
		assert.equal(item.name, operation); assert.equal(item.policy_available, false); assert.equal(item.policy, null); assert.equal(item.inputSchema.properties.lang, undefined);
		rows.push({ name: item.name, inputSchema: item.inputSchema });
	}
	assert.deepEqual(publicSurface(rows).map(({ name, inputSchema }) => ({ name, inputSchema })), JSON.parse(await readFile(new URL('./company-discovery-api.json', import.meta.url), 'utf8')));
	assert.equal(calls.length, 0);
});

test('full and compact directory search reject invalid selectors and discovery filters before HTTP', async t => {
	for (const mode of ['full', 'compact']) {
		const { rpc, calls } = await setup(t, { mode });
		for (const args of [{}, { q: 'Acme' }, { query: 'Acme', domain: 'acme.com' }, { ticker: 'NET', identifier: '001' }, { query: '' }, { country: '' }, { country: ' ' }, { country: 'USA' }, { industry_type: 'sic' }, { country: 'US', industry_type: 'sic' }, { industry: '0700', industry_type: 'naics' }, { industry: '700', industry_type: 'sic' }, { industry: '０７００', industry_type: 'sic' }, { industry: 700, industry_type: 'sic' }, { query: 'A', domain: 'a.com', country: 'US' }]) {
			const result = mode === 'full' ? await rpc.call('company_search', args) : await rpc.call('lookup', { operation: 'company_search', arguments: args });
			assert.equal(result.result.isError, true);
		}
		assert.equal(calls.length, 0);
	}
});

test('full and compact Company search accept a SIC code with or without the compatibility field', async t => {
	const directory = { companies: [profile], next: null };
	for (const mode of ['full', 'compact']) await t.test(mode, async t => {
		const { rpc, calls } = await setup(t, { mode, fetch: () => response(directory) });
		for (const filters of [{}, { country: 'US' }, { industry_type: 'sic' }]) {
			const args = { industry: '0700', ...filters };
			const result = mode === 'full' ? await rpc.call('company_search', args) : await rpc.call('lookup', { operation: 'company_search', arguments: args });
			assert.deepEqual(body(result), directory);
			const url = calls.at(-1).url;
			assert.equal(url.pathname, '/company');
			assert.equal(url.searchParams.get('industry'), '0700');
			assert.equal(url.searchParams.get('country'), filters.country ?? null);
			assert.equal(url.searchParams.get('industry_type'), filters.industry_type ?? null);
		}
		assert.equal(calls.length, 3);
	});
});

test('directory ID and search preserve profile fields, future codes, unknown fields and empty results', async t => {
	let value = profile;
	const { rpc, calls } = await setup(t, { fetch: () => response(value) });
	const details = { description: null, logo: null, social_profiles: [], founded: 1998, future: true };
	for (const extra of [{}, { legal_name: 'Prior legal name' }, { description: null, founded: null }, details]) {
		value = { ...profile, ...extra }; assert.deepEqual(body(await rpc.call('company_id', { id })), value);
		value = { companies: [{ ...value, match: { field: 'future-field', value: null, future: true } }], next: '/company?q=Cloudflare&cursor=opaque', future: [] };
		assert.deepEqual(body(await rpc.call('company_search', { query: 'Cloudflare' })), value);
	}
	value = { companies: [], next: null }; assert.deepEqual(body(await rpc.call('company_search', { domain: 'unknown.example.com' })), value);
	const before = calls.length;
	assert.equal((await rpc.call('company_id', { id, lang: 'fr' })).result.isError, true);
	assert.equal(calls.length, before);
});

test('directory API errors remain structured and ordinary transient failures retain retries', async t => {
	let status = 400;
	const error = { code: 'invalid_request', message: 'Invalid or expired cursor', docs: null, request_id: 'req_directory' };
	const { rpc, calls } = await setup(t, { fetch: () => response(error, status) });
	let result = await rpc.call('company_search', { query: 'Acme', cursor: 'stale' }); assert.equal(result.result.isError, true); assert.deepEqual(body(result), { ...error, retry_after: '0' }); assert.equal(calls.length, 1);
	status = 404; result = await rpc.call('company_id', { id }); assert.equal(result.result.isError, true); assert.deepEqual(body(result), { ...error, retry_after: '0' }); assert.equal(calls.length, 2);
	status = 503; await rpc.call('company_search', {query:'Example'}); assert.equal(calls.length, 5);
});

test('directory cancellation aborts the packed SDK request without retrying', async t => {
	let started, aborted; const fetching = new Promise(resolve => { started = resolve; }), cancelled = new Promise(resolve => { aborted = resolve; });
	const { rpc, calls } = await setup(t, { fetch: ({ init }) => new Promise((_, reject) => { init.signal.addEventListener('abort', () => { aborted(); reject(init.signal.reason); }, { once: true }); started(); }) });
	const pending = rpc.startRequest('tools/call', { name: 'company_search', arguments: { identifier: '0000081061', authority: 'SEC' } });
	await fetching; await rpc.notify('notifications/cancelled', { requestId: pending.id, reason: 'Stopped directory search' }); await cancelled;
	assert.equal(calls.length, 1); assert.equal(calls[0].init.signal.aborted, true); await rpc.close(); await pending.response;
});


test('full and compact Company tools preserve dated employees without inferring missing counts', async t => {
	for (const mode of ['full', 'compact']) await t.test(mode, async t => {
		let value;
		const { rpc, calls } = await setup(t, { mode, fetch: () => response(value) });
		const invoke = (name, args) => mode === 'full' ? rpc.call(name, args) : rpc.call('lookup', { operation: name, arguments: args });
		for (const details of [
			{}, { employees: null },
			{ employees: { count: 0, as_of: '2025-12-31', scope: 'legal_entity', method: 'reported', approximate: false } },
			{ employees: { count: 12500, as_of: '2026-06-30', scope: 'consolidated_group', method: 'reported', approximate: true } },
			{ employees: { count: 7, as_of: '2026-01-15', scope: 'future_scope', method: 'future_method', approximate: false, future: null } },
		]) {
			value = { ...profile, ...details };
			assert.deepEqual(body(await invoke('company_id', { id })), value);
			value = { companies: [{ ...value, match: { field: 'name', value: profile.name } }], next: null };
			assert.deepEqual(body(await invoke('company_search', { query: profile.name })), value);
		}
		assert.equal(calls.length, 10);
	});
});


test('country and exact SIC discovery work in full and compact mode with bound cursor inputs', async t => {
	for (const mode of ['full', 'compact']) await t.test(mode, async t => {
		const page = { companies: [{ ...profile, match: { field: 'filters', value: null } }], next: '/company?country=US&industry=0700&industry_type=sic&limit=2&cursor=opaque%2B%2F%3D' };
		const { rpc, calls } = await setup(t, { mode, fetch: () => response(page) });
		const operations = [
			{ country: 'US' }, { industry: '0700', industry_type: 'sic' },
			{ country: 'US', industry: '0700', industry_type: 'sic', limit: 2, cursor: new URL(page.next, 'https://api.parseapi.com').searchParams.get('cursor') },
			{ query: 'Example', country: 'US', industry: '0700', industry_type: 'sic' },
		];
		for (const args of operations) {
			const result = mode === 'full' ? await rpc.call('company_search', args) : await rpc.call('lookup', { operation: 'company_search', arguments: args });
			assert.deepEqual(body(result), page);
		}
		assert.deepEqual(calls.map(call => Object.fromEntries(call.url.searchParams)), [
			{ country: 'US' }, { industry: '0700', industry_type: 'sic' },
			{ country: 'US', industry: '0700', industry_type: 'sic', limit: '2', cursor: 'opaque+/=' },
			{ q: 'Example', country: 'US', industry: '0700', industry_type: 'sic' },
		]);
	});
});


test('full and compact Company tools preserve registration facts and source attribution', async t => {
 for (const mode of ['full', 'compact']) await t.test(mode, async t => {
  let value; const { rpc, calls } = await setup(t, { mode, fetch: () => response(value) });
  const invoke = (name, args) => mode === 'full' ? rpc.call(name, args) : rpc.call('lookup', { operation: name, arguments: args });
  const registration = {"authority":"RA000599","number":"0001234567","jurisdiction":{"country":"US","state":"CO"},"role":"domestic","legal_form":{"code":"DNC","name":"Domestic Non-profit Corporation"},"status":"Good Standing","formation_date":"2004-02-29","address":{"kind":"principal","line1":"12 Main St.","line2":"Suite 2","city":"Example","state":"CO","postal":"00123-0001","country_raw":"US"},"future":"retained"};
  for (const details of [{}, { registrations: null }, { registrations: [] }, { registrations: [registration], sources: [{"type":"business_register","url":"https://data.colorado.gov/Business/Business-Entities-in-Colorado/4ykn-tg5h","fields":["registrations"],"observed_at":"2026-09-23T15:00:52.763514Z","updated_at":null}] }, { registrations: [{ ...registration, role: 'future_role', formation_date: null, address: null }] }]) {
   value = { ...profile, ...details }; assert.deepEqual(body(await invoke('company_id', { id })), value);
   value = { companies: [{ ...value, match: { field: 'identifier', value: registration.number } }], next: null };
   assert.deepEqual(body(await invoke('company_search', { identifier: registration.number, authority: registration.authority })), value);
  }
  assert.equal(calls.length, 10);
 });
});
