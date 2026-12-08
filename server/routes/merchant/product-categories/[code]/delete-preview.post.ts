import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const code = getRouterParam(event, 'code');
	if (!code) throw createError({ statusCode: 400, statusMessage: 'Category Code is required' });
	return signedFetch(event, Routes.ProdCategories.DeletePreview(code), { method: 'POST', body: {} });
});
