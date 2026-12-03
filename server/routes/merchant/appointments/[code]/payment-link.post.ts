import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const code = getRouterParam(event, 'code');
	if (!code) throw createError({ status: 400, message: 'Appointment code is required' });
	const body = await readBody(event);
	return signedFetch(event, `${Routes.Appoinments.Single(encodeURIComponent(code))}/payment-link`, { method: 'POST', body });
});
