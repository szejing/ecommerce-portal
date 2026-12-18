import { createServer, request as httpRequest } from 'node:http';
import { once } from 'node:events';
import { createApp, createRouter, defineEventHandler, toNodeListener, toWebHandler } from 'h3';
import { beforeEach, expect, it, vi } from 'vitest';
import { certificateRequest } from '../../server/utils/certificate-request';

const { signedFetch } = vi.hoisted(() => ({ signedFetch: vi.fn() }));
vi.mock('#root/server/base_api', () => ({ signedFetch }));
const app = createApp();
const router = createRouter();
router.post('/events/:id/download', defineEventHandler(event => certificateRequest(event, 'download')));
router.put('/events/:id', defineEventHandler(event => certificateRequest(event)));
router.get('/events/:id/send', defineEventHandler(event => certificateRequest(event, 'send')));
app.use(router);
const request = toWebHandler(app);

beforeEach(() => signedFetch.mockReset());

it('streams private PDF bytes and keeps client-supplied merchant identity out of signed fetch options', async () => {
	const pdf = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
	signedFetch.mockResolvedValue({ ok: true, headers: new Headers({ 'content-type': 'application/pdf' }), _data: pdf });
	const input = { scope: { filters: {} }, confirmation: 'example', merchant_id: 'other-tenant' };
	const response = await request(new Request('http://localhost/events/event1/download', { method: 'POST', body: JSON.stringify(input) }));
	expect(response.status).toBe(200);
	expect(response.headers.get('content-type')).toBe('application/pdf');
	expect(response.headers.get('cache-control')).toBe('private, no-store');
	expect(response.headers.get('content-disposition')).toBe('attachment; filename="attendance-certificates.pdf"');
	expect(await response.text()).toBe('%PDF-1.7');
	expect(signedFetch).toHaveBeenCalledWith(expect.anything(), 'events/event1/tickets/certificates/download', {
		method: 'POST', body: { input }, raw: true, responseType: 'blob', ignoreResponseError: true, retry: 0,
	});
});

it('only forwards the batch ID to the signed, private status endpoint', async () => {
	signedFetch.mockResolvedValue({ batch: null });
	const response = await request(new Request('http://localhost/events/event1/send?batch_id=batch1&merchant_id=other-tenant'));
	expect(response.status).toBe(200);
	expect(response.headers.get('cache-control')).toBe('private, no-store');
	expect(await response.json()).toEqual({ batch: null });
	expect(signedFetch).toHaveBeenCalledWith(expect.anything(), 'events/event1/tickets/certificates/send', {
		method: 'GET', query: { batch_id: 'batch1' }, retry: 0,
	});
});

it('rejects non-PDF upstream replies rather than downloading them', async () => {
	signedFetch.mockResolvedValue({ ok: true, headers: new Headers({ 'content-type': 'application/json' }), _data: new Blob(['{}']) });
	const response = await request(new Request('http://localhost/events/event1/download', { method: 'POST', body: '{}' }));
	expect(response.status).toBe(502);
});

it('does not forward oversized certificate input', async () => {
	const response = await request(new Request('http://localhost/events/event1', { method: 'PUT', body: 'x'.repeat(7 * 1024 * 1024 + 1) }));
	expect(response.status).toBe(413);
	expect(signedFetch).not.toHaveBeenCalled();
});

it('rejects an oversized Node chunked body before its trailing chunks and keeps serving', async () => {
	const server = createServer(toNodeListener(app)).listen(0, '127.0.0.1');
	await once(server, 'listening');
	const address = server.address();
	if (!address || typeof address === 'string') throw new Error('Expected a loopback listener');
	const url = `http://127.0.0.1:${address.port}/events/event1/download`;
	try {
		const req = httpRequest(url, { method: 'POST', headers: { 'Transfer-Encoding': 'chunked' } });
		const response = once(req, 'response');
		req.write(Buffer.alloc(512 * 1024 + 1));
		const [res] = await response;
		expect(res.statusCode).toBe(413);
		res.resume();
		req.end('trailing data');
		await once(res, 'end');
		expect(signedFetch).not.toHaveBeenCalled();
		signedFetch.mockResolvedValue({ ok: true, headers: new Headers({ 'content-type': 'application/pdf' }), _data: new Blob(['%PDF-1.7']) });
		expect((await fetch(url, { method: 'POST', body: '{}' })).status).toBe(200);
	} finally {
		server.closeAllConnections();
		await new Promise<void>(resolve => server.close(() => resolve()));
	}
});
