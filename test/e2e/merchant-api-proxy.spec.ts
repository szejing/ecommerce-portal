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
		const server = createServer((req, res) => {
			const url = new URL(req.url ?? '/', 'http://127.0.0.1');
			const path = url.pathname.replace(/\/+$/, '') || '/';

			if (req.method === 'GET' && (path === '/api/settings' || path === '/api/settings/')) {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ value: [], '@odata.count': 0 }));
				return;
			}

			if (req.method === 'GET' && (path === '/api/heartbeat' || path === '/api/heartbeat/')) {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ status: 'ok', service: 'ecommerce-backend' }));
				return;
			}

			if (req.method === 'POST' && (path === '/api/auth/login' || path === '/api/auth/login/')) {
				res.writeHead(200, { 'Content-Type': 'application/json' });
				res.end(JSON.stringify({ access_token: 'mock-token', token_type: 'Bearer' }));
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
		expect(data).toEqual({ value: [], '@odata.count': 0 });
	});

	test('GET /merchant/heartbeat returns upstream JSON', async () => {
		const data = await $fetch('/merchant/heartbeat');
		expect(data).toMatchObject({ status: 'ok', service: 'ecommerce-backend' });
	});

	test('POST /merchant/auth/login returns upstream JSON', async () => {
		const data = await $fetch('/merchant/auth/login', {
			method: 'POST',
			body: { email: 'a@b.com', password: 'x' },
		});
		expect(data).toMatchObject({ access_token: 'mock-token', token_type: 'Bearer' });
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
