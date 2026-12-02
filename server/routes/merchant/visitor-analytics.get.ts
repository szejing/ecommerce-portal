import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler((event) => {
	setResponseHeader(event, 'Cache-Control', 'private, no-store');
	return signedFetch(event, Routes.VisitorAnalytics.Report(), {
		method: 'GET',
		query: getQuery(event),
	});
});
