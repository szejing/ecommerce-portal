import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const code = getRouterParam(event, 'code');
	if (!code) throw createError({ status: 400, message: 'Appointment code is required' });
	return signedFetch(event, Routes.MyAppointments.Single(code), { method: 'GET' });
});
