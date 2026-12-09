import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const staffId = getRouterParam(event, 'staffId');
	if (!staffId) throw createError({ status: 400, message: 'Staff ID is required' });
	const id = getRouterParam(event, 'id');
	if (!id) throw createError({ status: 400, message: 'Time off ID is required' });
	return signedFetch(event, Routes.StaffRoles.TimeOffEntry(staffId, id), { method: 'DELETE' });
});
