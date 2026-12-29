import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler((event) => {
	setResponseHeader(event, 'Cache-Control', 'private, no-store');
	const { kind, search, page } = getQuery(event);
	const query = Object.fromEntries(Object.entries({ kind, search, page }).filter(([, value]) => value !== undefined));
	return signedFetch(event, Routes.Affiliates.CommissionOptions(), { method: 'GET', query });
});
