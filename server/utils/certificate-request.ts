import type { H3Event } from 'h3';
import { IncomingMessage } from 'node:http';
import { createError, getMethod, getQuery, getRequestWebStream, getRouterParam, setHeader } from 'h3';
import { signedFetch } from '#root/server/base_api';

function readNodeBody(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		const chunks: Buffer[] = [];
		let bytes = 0;
		function onData(chunk: Buffer) {
			bytes += chunk.length;
			if (bytes <= maxBytes) {
				chunks.push(chunk);
				return;
			}
			// Detach only our collector and drain without buffering. Destroying the
			// socket would prevent the caller from receiving the 413 response.
			req.off('data', onData).off('end', onEnd);
			chunks.length = 0;
			req.resume();
			reject(createError({ statusCode: 413, statusMessage: 'Certificate input is too large' }));
		}
		function onEnd() {
			cleanup();
			resolve(Buffer.concat(chunks, bytes));
		}
		function onError() {
			cleanup();
			reject(createError({ statusCode: 400, statusMessage: 'Incomplete certificate input' }));
		}
		function cleanup() {
			req.off('data', onData).off('end', onEnd).off('error', onError).off('close', onError);
		}
		if (req.readableEnded || req.destroyed) return onError();
		req.on('data', onData).once('end', onEnd).once('error', onError).once('close', onError);
	});
}

async function readWebBody(event: H3Event, maxBytes: number) {
	const reader = getRequestWebStream(event)?.getReader();
	if (!reader) throw createError({ statusCode: 400, statusMessage: 'Certificate input is required' });
	const chunks: Uint8Array[] = [];
	let bytes = 0;
	try {
		while (true) {
			const { value, done } = await reader.read();
			if (done) break;
			bytes += value.byteLength;
			if (bytes > maxBytes) {
				void reader.cancel().catch(() => {});
				throw createError({ statusCode: 413, statusMessage: 'Certificate input is too large' });
			}
			chunks.push(value);
		}
		return Buffer.concat(chunks, bytes);
	} finally {
		reader.releaseLock();
	}
}

async function readCertificateInput(event: H3Event, maxBytes: number) {
	const req = event.node.req;
	const body = req instanceof IncomingMessage && !event.web
		? await readNodeBody(req, maxBytes)
		: await readWebBody(event, maxBytes);
	try {
		return JSON.parse(body.toString('utf8')) as unknown;
	} catch {
		throw createError({ statusCode: 400, statusMessage: 'Invalid certificate input' });
	}
}

export async function certificateRequest(event: H3Event, operation?: 'sample' | 'preflight' | 'download' | 'send') {
	const id = getRouterParam(event, 'id');
	if (!id) throw createError({ statusCode: 400, statusMessage: 'Event ID is required' });
	const method = getMethod(event);
	const path = `events/${encodeURIComponent(id)}/tickets/certificates${operation ? `/${operation}` : ''}`;
	// The tenant comes only from the portal session cookie, not a submitted merchant_id.
	const body = method === 'GET' ? undefined : { input: await readCertificateInput(event, method === 'PUT' ? 7 * 1024 * 1024 : 512 * 1024) };
	const binary = operation === 'sample' || operation === 'download';
	setHeader(event, 'Cache-Control', 'private, no-store');
	if (method === 'GET' && operation === 'send') {
		const { batch_id } = getQuery(event);
		return signedFetch(event, path, { method, query: batch_id === undefined ? undefined : { batch_id }, retry: 0 });
	}
	if (!binary) return signedFetch(event, path, { method, body, retry: 0 });
	const result = await signedFetch(event, path, { method, body, retry: 0, responseType: 'blob', raw: true, ignoreResponseError: true });
	if (!result.ok) throw createError({ statusCode: result.status, statusMessage: 'Certificate PDF unavailable' });
	if (!result.headers.get('content-type')?.toLowerCase().startsWith('application/pdf') || !(result._data instanceof Blob) || !result._data.size) {
		throw createError({ statusCode: 502, statusMessage: 'Certificate endpoint did not return a PDF' });
	}
	setHeader(event, 'Content-Type', 'application/pdf');
	setHeader(event, 'Content-Disposition', `attachment; filename="${operation === 'sample' ? 'certificate-sample.pdf' : 'attendance-certificates.pdf'}"`);
	setHeader(event, 'X-Content-Type-Options', 'nosniff');
	return result._data;
}
