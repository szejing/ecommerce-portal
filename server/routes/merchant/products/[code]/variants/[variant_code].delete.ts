import { sendCatalogRequest } from '#root/server/utils/catalog-deletion';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const code = getRouterParam(event, 'code', { decode: true });
	const variant_code = getRouterParam(event, 'variant_code', { decode: true });
	if (!code || !variant_code) throw createError({ statusCode: 400, statusMessage: 'Missing catalog record identifier' });
	return sendCatalogRequest(event, Routes.Products.DeleteVariant(code, variant_code), 'DELETE', await readBody(event));
});
