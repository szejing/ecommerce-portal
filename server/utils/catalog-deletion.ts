import type { H3Event } from 'h3';
import { getErrorResponse } from 'yeppi-common';
import { signedFetch } from '#root/server/base_api';

export async function sendCatalogRequest(event: H3Event, path: string, method: 'POST' | 'PATCH' | 'DELETE', body: unknown) {
	try {
		return await signedFetch(event, path, { method, body });
	} catch (error) {
		const upstream = getErrorResponse(error);
		if (!upstream) throw error;
		throw createError({ statusCode: upstream.statusCode, data: { error: upstream } });
	}
}
