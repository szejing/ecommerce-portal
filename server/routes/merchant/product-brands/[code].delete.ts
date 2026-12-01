import { sendCatalogRequest } from '#root/server/utils/catalog-deletion';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const code = getRouterParam(event, 'code', { decode: true });
	if (!code) throw createError({ statusCode: 400, statusMessage: 'Missing catalog record identifier' });
	return sendCatalogRequest(event, Routes.ProductBrands.Delete(code), 'DELETE', await readBody(event));
});
