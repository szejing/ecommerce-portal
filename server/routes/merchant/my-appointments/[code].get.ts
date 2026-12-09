import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	return signedFetch(event, Routes.MyAppointments.Single(getRouterParam(event, 'code')!), { method: 'GET' });
});
