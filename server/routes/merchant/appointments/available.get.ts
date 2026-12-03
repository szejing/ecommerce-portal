import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const query = getQuery(event);
	return signedFetch(event, Routes.Appoinments.Available(), { method: 'GET', query });
});
