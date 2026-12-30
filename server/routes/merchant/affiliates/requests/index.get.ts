import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler((event) => {
	setResponseHeader(event, 'Cache-Control', 'private, no-store');
	const { page = '1', status = 'pending' } = getQuery(event);
	return signedFetch(event, Routes.Affiliates.Requests(), { query: { page, status } });
});
