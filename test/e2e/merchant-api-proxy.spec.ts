import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { getRandomPort } from 'get-port-please';
import { afterAll, describe, expect, test } from 'vitest';
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e';

/**
 * Spins up a minimal upstream API so Nitro merchant proxy routes can be exercised
 * without a real ecommerce backend (see https://nuxt.com/docs/4.x/getting-started/testing#end-to-end-testing).
 */
function startMockBackend(): Promise<{ baseUrl: string; close: () => Promise<void> }> {
	return new Promise((resolve, reject) => {
		let renewals = 0;
		const server = createServer((req, res) => {
			const url = new URL(req.url ?? '/', 'http://127.0.0.1');
			const path = url.pathname.replace(/\/+$/, '') || '/';

			if (req.method === 'GET' && (path === '/api/settings' || path === '/api/settings/')) {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ 'value': [], '@odata.count': 0 }));
				return;
			}

			if (req.method === 'GET' && path === '/api/vouchers/options/scope') {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ package: 'events', events: [{ id: 'race', name: 'City Race', ticket_types: [{ id: 'adult', name: 'Adult' }] }] }));
				return;
			}

			if (req.method === 'GET' && path === '/api/vouchers/SCOPE-OPTIONS') {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ code: 'SCOPE-OPTIONS', description: 'Legacy voucher' }));
				return;
			}

			if (req.method === 'GET' && (path === '/api/heartbeat' || path === '/api/heartbeat/')) {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ status: 'ok', service: 'ecommerce-backend' }));
				return;
			}

			if (path === '/api/auth/refresh') {
				let body = '';
				req.on('data', (chunk) => {
					body += chunk;
				});
				req.on('end', () => {
					const offline = JSON.parse(body).refresh_token === 'offline';
					const count = ++renewals;
					setTimeout(() => {
						res.writeHead(offline ? 503 : 200, { 'Content-Type': 'application/json' });
						res.end(JSON.stringify(offline ? {} : { token: `new-${count}`, refresh_token: 'rotated' }));
					}, 100);
				});
				return;
			}

			if (path === '/api/auth/login' || path === '/api/auth/verify' || path === '/api/platform/auth/verify') {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({
					user: { id: 'staff', name: req.headers.authorization ? 'Verified' : 'Login' },
					exclude_routes: [], token: 'mock-token', refresh_token: 'mock-refresh',
				}));
				return;
			}

			if (path === '/api/auth/logout') {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ response_code: 200 }));
				return;
			}

			if (req.method === 'GET' && path === '/api/oauth/easyparcel/start') {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ authorize_url: 'https://api.easyparcel.com/oauth/login?client_id=mock' }));
				return;
			}

			if (req.method === 'POST' && path === '/api/oauth/easyparcel/callback') {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ status: 200, message: 'Connected' }));
				return;
			}

			if (req.method === 'POST' && path === '/api/oauth/easyparcel/disconnect') {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ status: 200, message: 'Disconnected' }));
				return;
			}

			if (req.method === 'PUT' && path === '/api/events/evt-1/addons') {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ id: 'evt-1', addon_requirement: 'compulsory', addon_quantity_mode: 'follow_ticket_qty', addons: [] }));
				return;
			}

			if (req.method === 'PATCH' && path === '/api/affiliates/requests/reviewed-request') {
				res.writeHead(409, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ error: { statusCode: 409, code: 409, message: 'This affiliate request has already been reviewed' } }));
				return;
			}
			if (path === '/api/affiliates/statement-fixture/statements/stale/send') {
				res.writeHead(409, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ error: {
					statusCode: 409, code: 409, message: 'Statement recipient changed',
					metadata: { code: 'AFFILIATE_STATEMENT_RECIPIENT_CHANGED', diagnostic: 'upstream-only' },
				} }));
				return;
			}
			if (path === '/api/affiliates/requests' || path.startsWith('/api/affiliates/requests/') || path === '/api/affiliates/commission-report' || path === '/api/affiliates/commission-report/options' || path.startsWith('/api/affiliates/statement-fixture/')) {
				let body = '';
				req.on('data', (chunk) => {
					body += chunk;
				});
				req.on('end', () => {
					res.writeHead(200, { 'Content-Type': 'application/json' });
					res.end(JSON.stringify({
						path, method: req.method, query: Object.fromEntries(url.searchParams), body: body ? JSON.parse(body) : null,
						merchant: req.headers['x-merchant-id'], authenticated: req.headers.authorization === 'Bearer fixture-token', signed: Boolean(req.headers['x-signature'] && req.headers['x-timestamp']),
					}));
				});
				return;
			}

			const eventAffiliatePath = '/api/events/event-affiliate-fixture';
			if (req.method === 'GET' && path === `${eventAffiliatePath}/affiliates`) {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ affiliates: [] }));
				return;
			}
			if (req.method === 'PUT' && path === `${eventAffiliatePath}/affiliates/affiliate-1`) {
				let body = '';
				req.on('data', (chunk) => {
					body += chunk;
				});
				req.on('end', () => {
					res.writeHead(200, { 'Content-Type': 'application/json' });
					res.end(JSON.stringify({ affiliate_id: 'affiliate-1', slug: 'AFF1', body: JSON.parse(body), merchant: req.headers['x-merchant-id'] }));
				});
				return;
			}
			if (req.method === 'GET' && path === `${eventAffiliatePath}/affiliate-report`) {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ rows: [], from: url.searchParams.get('from'), to: url.searchParams.get('to'), generated_at: '2026-12-20T00:00:01.000Z', needs_refund_review_count: 0 }));
				return;
			}

			res.writeHead(404, { 'Content-Type': 'application/json' });
			res.end(JSON.stringify({ error: 'mock not found', path }));
		});

		server.listen(0, '127.0.0.1', () => {
			const addr = server.address() as AddressInfo;
			resolve({
				baseUrl: `http://127.0.0.1:${addr.port}`,
				close: () =>
					new Promise((resClose, rej) => {
						server.close((err) => (err ? rej(err) : resClose()));
					}),
			});
		});

		server.on('error', reject);
	});
}

describe('merchant Nitro API (proxied to mock upstream)', async () => {
	const mock = await startMockBackend();

	// Align Nitro bind port with NITRO_PORT (Nitro prefers NITRO_PORT over PORT; avoids clashes with a dev shell).
	const nitroPort = await getRandomPort('127.0.0.1');

	process.env.BASE_URL = mock.baseUrl;
	process.env.NUXT_PUBLIC_BASE_URL = mock.baseUrl;
	process.env.API_KEY = 'test-api-key';
	process.env.API_KEY_SECRET = 'test-api-secret';

	// `dev: true` uses nuxi dev + a readiness loop; production `node .output/server/index.mjs` + get-port-please's
	// waitForPort can fail when Nitro binds 0.0.0.0 (see https://nuxt.com/docs/4.x/getting-started/testing#end-to-end-testing).
	await setup({
		dev: true,
		port: nitroPort,
		env: {
			NITRO_PORT: String(nitroPort),
			BASE_URL: mock.baseUrl,
			NUXT_PUBLIC_BASE_URL: mock.baseUrl,
			API_KEY: 'test-api-key',
			API_KEY_SECRET: 'test-api-secret',
			REQUEST_SIGNATURE_SECRET: 'fixture-signature-secret',
			NUXT_REQUEST_SIGNATURE_SECRET: 'fixture-signature-secret',
		},
		setupTimeout: 300_000,
		teardownTimeout: 60_000,
	});

	afterAll(async () => {
		await mock.close();
	});

	test('merchant affiliate requests proxy uses the session tenant and allows only decision fields', async () => {
	const path = '/merchant/affiliates/requests';
	const headers = { cookie: 'x-merchant-id=M00001; access-token=fixture-token', 'content-type': 'application/json' };
	const list = await fetch(`${path}?page=2&status=approved&merchant_id=M-forged`, { headers });
	expect(list.status).toBe(200);
	expect(list.headers.get('cache-control')).toContain('no-store');
	expect(await list.json()).toEqual({ path: '/api/affiliates/requests', method: 'GET', query: { page: '2', status: 'approved' }, body: null, merchant: 'M00001', authenticated: true, signed: true });
	const decision = await fetch(`${path}/fixture-request`, {
		method: 'PATCH', headers, body: JSON.stringify({ decision: 'approved', tier_id: 5, merchant_id: 'M-forged', user: { id: 'forged' } }),
	});
	expect(decision.status).toBe(200);
	expect(await decision.json()).toEqual({ path: '/api/affiliates/requests/fixture-request', method: 'PATCH', query: {}, body: { decision: 'approved', tier_id: 5 }, merchant: 'M00001', authenticated: true, signed: true });
	const conflict = await fetch(`${path}/reviewed-request`, {
		method: 'PATCH', headers, body: JSON.stringify({ decision: 'rejected' }),
	});
	expect(conflict.status).toBe(409);
	expect(await conflict.json()).toMatchObject({ data: { error: { statusCode: 409, message: 'This affiliate request has already been reviewed' } } });
});

test('merchant commission and private statement proxies sign every request and constrain its payload', async () => {
		const root = '/affiliates';
		const affiliate = `${root}/statement-fixture`;
		const cases = [
			{ path: `${root}/commission-report`, method: 'GET', query: { page: '2', affiliate_id: 'a', category: 'event', event_id: 'e', from: '2026-12-01', to: '2026-12-30' } },
			{ path: `${root}/commission-report/options`, method: 'GET', query: { kind: 'event', search: 'City & Trail', page: '2' } },
			{ path: `${root}/commission-report/options`, method: 'GET', query: { kind: 'affiliate', search: '', page: '1' } },
			{ path: `${affiliate}/statement-recipient`, method: 'GET' },
			{ path: `${affiliate}/statement-recipient/challenge`, method: 'POST', body: {} },
			{ path: `${affiliate}/statement-recipient/verify`, method: 'POST', body: { code: '012345' } },
			{ path: `${affiliate}/statements/preview`, method: 'POST', body: { category: 'service', from: '2026-12-01', to: '2026-12-30' } },
			{ path: `${affiliate}/statements/s1/send`, method: 'POST', body: {} },
			{ path: `${affiliate}/statements`, method: 'GET' },
		] as const;
		for (const { path, method, ...fields } of cases) {
			const query = 'query' in fields ? fields.query : undefined;
			const body = 'body' in fields ? fields.body : undefined;
			const res = await fetch(`/merchant${path}${query ? `?${new URLSearchParams({ ...query, merchant_id: 'M-forged' })}` : ''}`, {
				method,
				headers: { 'cookie': ['x-merchant-id=M00001', 'access-token=fixture-token'].join('; '), 'content-type': 'application/json' },
				body: body ? JSON.stringify({ ...body, email: 'override@example.test', merchant_id: 'M-forged' }) : undefined,
			});
			expect(res.status, path).toBe(200);
			expect(res.headers.get('cache-control')).toContain('no-store');
			expect(await res.json()).toEqual({ path: `/api${path}`, method, query: query ?? {}, body: body ?? null, merchant: 'M00001', authenticated: true, signed: true });
		}
	});

	test('merchant statement send proxy preserves the recipient-change conflict metadata', async () => {
		const res = await fetch('/merchant/affiliates/statement-fixture/statements/stale/send', {
			method: 'POST',
			headers: { cookie: 'x-merchant-id=M00001; access-token=fixture-token' },
		});
		expect(res.status).toBe(409);
		expect(res.headers.get('cache-control')).toContain('no-store');
		const body = await res.json();
		expect(body.data.error.metadata).toEqual({ code: 'AFFILIATE_STATEMENT_RECIPIENT_CHANGED' });
		expect(body.data.error.statusCode).toBe(409);
	});

	test('GET /merchant/settings/many returns upstream JSON', async () => {
		const data = await $fetch('/merchant/settings/many');
		expect(data).toEqual({ 'value': [], '@odata.count': 0 });
	});

	test('GET /merchant/vouchers/options/scope forwards the package and ticket types', async () => {
		const data = await $fetch('/merchant/vouchers/options/scope');
		expect(data).toEqual({ package: 'events', events: [{ id: 'race', name: 'City Race', ticket_types: [{ id: 'adult', name: 'Adult' }] }] });
	});

	test('GET /merchant/vouchers/SCOPE-OPTIONS forwards the legacy voucher detail', async () => {
		const data = await $fetch('/merchant/vouchers/SCOPE-OPTIONS');
		expect(data).toEqual({ code: 'SCOPE-OPTIONS', description: 'Legacy voucher' });
	});

	test('GET /merchant/heartbeat returns upstream JSON', async () => {
		const data = await $fetch('/merchant/heartbeat');
		expect(data).toMatchObject({ status: 'ok', service: 'ecommerce-backend' });
	});

	test('login keeps both credentials in HttpOnly cookies', async () => {
		const res = await fetch('/merchant/auth/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ merchant_id: 'M00001', email_address: 'a@b.com', password: 'x' }),
		});
		expect(await res.json()).toEqual({ user: { id: 'staff', name: 'Login' }, exclude_routes: [] });
		const cookies = res.headers.getSetCookie();
		for (const name of ['access-token', 'refresh-token']) {
			const cookie = cookies.find((entry) => entry.startsWith(name + '='));
			expect(cookie).toMatch(/HttpOnly/i);
			expect(cookie).toMatch(/SameSite=Lax/i);
		}
	});

	test('two tabs share a renewal and both verify with the new access token', async () => {
		const verify = () => fetch('/merchant/auth/verify', {
			method: 'POST', headers: { cookie: 'refresh-token=old; x-merchant-id=M00001' },
		});
		const responses = await Promise.all([verify(), verify()]);
		for (const res of responses) {
			expect(await res.json()).toEqual({ user: { id: 'staff', name: 'Verified' }, exclude_routes: [] });
			expect(res.headers.get('set-cookie')).toContain('refresh-token=rotated');
		}
		expect(responses[0]!.headers.getSetCookie()).toEqual(responses[1]!.headers.getSetCookie());
	});

	test('unavailable refresh service leaves cookies untouched', async () => {
		const res = await fetch('/merchant/auth/verify', {
			method: 'POST', headers: { cookie: 'refresh-token=offline; x-merchant-id=M00001' },
		});
		expect(res.status).toBe(503);
		expect(res.headers.get('set-cookie')).toBeNull();
	});

	test('a duplicated page forwards renewed cookies without putting tokens in HTML', async () => {
		const res = await fetch('/', {
			redirect: 'manual',
			headers: { cookie: 'refresh-token=page; x-merchant-id=M00001' },
		});
		expect(res.status).toBe(200);
		expect(res.headers.get('set-cookie')).toContain('refresh-token=rotated');
		const html = await res.text();
		expect(html).not.toContain('mock-refresh');
		expect(html).not.toContain('mock-token');
	}, 60000);

	test('a page with no credentials redirects to login', async () => {
		const res = await fetch('/', { redirect: 'manual', headers: { cookie: 'x-merchant-id=M00001' } });
		expect(res.status).toBe(302);
		expect(res.headers.get('location')).toMatch(/\/login$/);
	});

	test('a page with a temporary renewal failure retains its session', async () => {
		const res = await fetch('/', {
			redirect: 'manual',
			headers: { cookie: 'refresh-token=offline; x-merchant-id=M00001' },
		});
		expect(res.status).toBe(503);
		expect(res.headers.get('set-cookie') ?? '').not.toMatch(/(refresh|access)-token=/);
		const html = await res.text();
		expect(html).toContain('Try again');
		expect(html).toContain('Back to login');
		expect(html).not.toContain('Session verification unavailable');
		expect(html).not.toContain('Stack Trace');
		expect(html).not.toContain('id="home"');
	});

	test('platform verify strips upstream tokens', async () => {
		const res = await fetch('/platform/auth/verify', {
			method: 'POST', headers: { cookie: 'access-token=mock-token; x-merchant-id=MASTER' },
		});
		expect(await res.json()).toEqual({ user: { id: 'staff', name: 'Verified' }, exclude_routes: [] });
	});

	test('logout expires both credentials', async () => {
		const res = await fetch('/merchant/auth/logout', {
			method: 'POST', headers: { cookie: 'access-token=mock-token; x-merchant-id=M00001' },
		});
		expect(res.headers.getSetCookie().filter((item) => /^(access|refresh)-token=;.*Max-Age=0/i.test(item))).toHaveLength(2);
	});

	test('GET /merchant/oauth/easyparcel/start redirects guests to login', async () => {
		const res = await fetch('/merchant/oauth/easyparcel/start', {
			redirect: 'manual',
		});
		expect(res.status).toBe(302);
		expect(res.headers.get('location')).toMatch(/\/login$/);
	});

	test('GET /merchant/oauth/easyparcel/start redirects staff to EasyParcel', async () => {
		const res = await fetch('/merchant/oauth/easyparcel/start', {
			redirect: 'manual',
			headers: {
				cookie: 'access-token=mock-token; x-merchant-id=M00001',
			},
		});
		expect(res.status).toBe(302);
		expect(res.headers.get('location')).toBe(
			'https://api.easyparcel.com/oauth/login?client_id=mock',
		);
	});

	test('GET /merchant/oauth/easyparcel/callback redirects to Configuration', async () => {
		const res = await fetch(
			'/merchant/oauth/easyparcel/callback?code=c1&state=s1',
			{
				redirect: 'manual',
				headers: {
					cookie: 'access-token=mock-token; x-merchant-id=M00001',
				},
			},
		);
		expect(res.status).toBe(302);
		expect(res.headers.get('location')).toMatch(/\/settings\/configuration$/);
	});

	test('POST /merchant/oauth/easyparcel/disconnect returns upstream JSON', async () => {
		const data = await $fetch('/merchant/oauth/easyparcel/disconnect', {
			method: 'POST',
			headers: {
				cookie: 'access-token=mock-token; x-merchant-id=M00001',
			},
		});
		expect(data).toMatchObject({ status: 200, message: 'Disconnected' });
	});

	test('PUT /merchant/events/:id/addons proxies to backend events/:id/addons', async () => {
		const data = await $fetch('/merchant/events/evt-1/addons', {
			method: 'PUT',
			headers: {
				cookie: 'access-token=mock-token; x-merchant-id=M00001',
			},
			body: {
				addon_requirement: 'compulsory',
				addon_quantity_mode: 'follow_ticket_qty',
				addons: [{ product_code: 'TEE-01' }],
			},
		});
		expect(data).toMatchObject({
			id: 'evt-1',
			addon_requirement: 'compulsory',
			addon_quantity_mode: 'follow_ticket_qty',
		});
	});

	test('event affiliate proxy forwards list, assignment body and UTC report bounds', async () => {
		const path = '/merchant/events/event-affiliate-fixture';
		const headers = { cookie: 'access-token=mock-token; x-merchant-id=M00001' };
		const body = { rate: 12.5, scope: 'tickets_and_addons', is_active: false };
		const query = { from: '2026-12-01T00:00:00.000Z', to: '2026-12-20T00:00:00.000Z' };
		await expect($fetch(`${path}/affiliates`, { headers })).resolves.toEqual({ affiliates: [] });
		await expect($fetch(`${path}/affiliates/affiliate-1`, {
			headers, method: 'PUT', body: { ...body, merchant_id: 'ignored-fixture' },
		})).resolves.toEqual({ affiliate_id: 'affiliate-1', slug: 'AFF1', body, merchant: 'M00001' });
		await expect($fetch(`${path}/affiliate-report`, { headers, query })).resolves.toMatchObject({ rows: [], ...query, needs_refund_review_count: 0 });
	});
});
