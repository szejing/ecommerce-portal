import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const code = encodeURIComponent(getRouterParam(event, 'code')!);
	return signedFetch(event, `${Routes.Appoinments.Single(code)}/assign-staff`, { method: 'PATCH', body: await readBody(event) });
});
