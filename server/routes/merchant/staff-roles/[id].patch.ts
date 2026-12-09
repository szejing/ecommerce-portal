import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const id = getRouterParam(event, 'id');
	if (!id) throw createError({ status: 400, message: 'Staff role ID is required' });
	return signedFetch(event, Routes.StaffRoles.Single(id), { method: 'PATCH', body: await readBody(event) });
});
