import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';
import { statementFilters, statementParam } from '#root/server/utils/affiliate-statement';

export default defineEventHandler(async (event) => {
	setResponseHeader(event, 'Cache-Control', 'private, no-store');
	return signedFetch(event, Routes.Affiliates.StatementPreview(statementParam(event, 'id')), { method: 'POST', body: statementFilters(await readBody(event)), retry: 0 });
});
