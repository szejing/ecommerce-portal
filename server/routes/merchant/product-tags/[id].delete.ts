import { sendCatalogRequest } from '#root/server/utils/catalog-deletion';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const id = getRouterParam(event, 'id');
	if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing catalog record identifier' });
	return sendCatalogRequest(event, Routes.ProdTags.Delete(Number(id)), 'DELETE', await readBody(event));
});
