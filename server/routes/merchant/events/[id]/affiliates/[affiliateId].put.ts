import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const id = getRouterParam(event, 'id', { decode: true });
	const affiliateId = getRouterParam(event, 'affiliateId', { decode: true });
	if (!id || !affiliateId) throw createError({ statusCode: 400, statusMessage: 'Event and affiliate IDs are required' });
	return signedFetch(event, Routes.Events.Affiliate(encodeURIComponent(id), encodeURIComponent(affiliateId)), {
		method: 'PUT', body: await readBody(event),
	});
});
