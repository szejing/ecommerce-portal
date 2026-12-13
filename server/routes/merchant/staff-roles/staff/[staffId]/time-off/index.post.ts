import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const staffId = getRouterParam(event, 'staffId');
	if (!staffId) throw createError({ status: 400, message: 'Staff ID is required' });
	return signedFetch(event, Routes.StaffRoles.TimeOff(staffId), { method: 'POST', body: await readBody(event) });
});
