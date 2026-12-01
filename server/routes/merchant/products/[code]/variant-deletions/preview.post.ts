import { sendCatalogRequest } from '#root/server/utils/catalog-deletion';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const code = getRouterParam(event, 'code', { decode: true });
	if (!code) throw createError({ statusCode: 400, statusMessage: 'Product Code is required' });
	return sendCatalogRequest(event, Routes.Products.VariantDeletionsPreview(code), 'POST', await readBody(event));
});
