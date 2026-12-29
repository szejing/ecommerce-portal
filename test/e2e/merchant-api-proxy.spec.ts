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
		},
		setupTimeout: 300_000,
		teardownTimeout: 60_000,
	});

	afterAll(async () => {
		await mock.close();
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
});
