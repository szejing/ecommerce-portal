import { Routes } from '#root/server/routes.server';
import { signedFetch } from '#root/server/base_api';

export default defineEventHandler(async (event) => {
	const id = encodeURIComponent(getRouterParam(event, 'id') || '');
	setHeader(event, 'Cache-Control', 'private, no-store');
	const csv = await signedFetch(event, Routes.Events.Participants(id) + '/export', {
		method: 'GET',
		query: getQuery(event),
		responseType: 'text',
	});
	setHeader(event, 'Content-Type', 'text/csv; charset=utf-8');
	setHeader(event, 'Content-Disposition', 'attachment; filename="participants.csv"');
	return csv;
});
