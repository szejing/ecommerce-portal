import type { FetchError } from 'ofetch';
import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';
import { statementParam } from '#root/server/utils/affiliate-statement';

export default defineEventHandler(async (event) => {
	setResponseHeader(event, 'Cache-Control', 'private, no-store');
	const path = Routes.Affiliates.StatementSend(statementParam(event, 'id'), statementParam(event, 'statementId'));
	try {
		return await signedFetch(event, path, { method: 'POST', body: {}, retry: 0 });
	} catch (error) {
		const upstream = error as FetchError<{ code?: unknown; error?: { code?: unknown; metadata?: { code?: unknown } } }> | null;
		const body = upstream?.data;
		const code = body?.error?.metadata?.code ?? body?.error?.code ?? body?.code;
		if (upstream?.statusCode === 409 && code === 'AFFILIATE_STATEMENT_RECIPIENT_CHANGED') {
			throw createError({ statusCode: 409, data: { error: { statusCode: 409, message: 'Statement recipient changed', metadata: { code } } } });
		}
		throw error;
	}
});
