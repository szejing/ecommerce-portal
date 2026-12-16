import { Routes } from '#root/server/routes.server';
import { signedFetch } from '#root/server/base_api';

export default defineEventHandler(async (event) => {
	const id = encodeURIComponent(getRouterParam(event, 'id') || '');
	setHeader(event, 'Cache-Control', 'private, no-store');
	return signedFetch(event, Routes.Events.Participants(id), { method: 'GET', query: getQuery(event) });
});
