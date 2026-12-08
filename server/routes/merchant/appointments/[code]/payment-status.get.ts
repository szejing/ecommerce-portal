import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const code = getRouterParam(event, 'code');
	if (!code) throw createError({ status: 400, message: 'Appointment code is required' });
	const query = getQuery(event);
	return signedFetch(event, `${Routes.Appoinments.Single(encodeURIComponent(code))}/payment-status`, { method: 'GET', query });
});
