import { Routes } from '#root/server/routes.server';
import { signedFetch } from '#root/server/base_api';

export default defineEventHandler(async (event) => {
	const csv = await signedFetch(event, Routes.Events.Export(), {
		method: 'GET',
		query: getQuery(event),
		responseType: 'text',
	});
	setHeader(event, 'Content-Type', 'text/csv; charset=utf-8');
	setHeader(event, 'Content-Disposition', 'attachment; filename="events.csv"');
	return csv;
});
