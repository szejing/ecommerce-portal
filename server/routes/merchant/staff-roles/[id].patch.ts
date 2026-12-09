import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	return signedFetch(event, Routes.StaffRoles.Single(getRouterParam(event, 'id')!), { method: 'PATCH', body: await readBody(event) });
});
