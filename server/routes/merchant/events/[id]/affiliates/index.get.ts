import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler((event) => {
	const id = getRouterParam(event, 'id', { decode: true });
	if (!id) throw createError({ statusCode: 400, statusMessage: 'Event ID is required' });
	return signedFetch(event, Routes.Events.Affiliates(encodeURIComponent(id)), { method: 'GET' });
});
