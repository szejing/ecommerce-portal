import { getErrorResponse } from 'yeppi-common';
import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const code = getRouterParam(event, 'code');
	if (!code) throw createError({ statusCode: 400, statusMessage: 'Category Code is required' });
	const body = await readBody(event);

	try {
		return await signedFetch(event, Routes.ProdCategories.Delete(code), { method: 'DELETE', body });
	} catch (error) {
		const upstream = getErrorResponse(error);
		if (!upstream) throw error;
		throw createError({ statusCode: upstream.statusCode, data: { error: upstream } });
	}
});
