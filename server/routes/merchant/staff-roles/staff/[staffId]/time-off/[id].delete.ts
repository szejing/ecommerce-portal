import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	return signedFetch(event, Routes.StaffRoles.TimeOffEntry(getRouterParam(event, 'staffId')!, getRouterParam(event, 'id')!), { method: 'DELETE' });
});
