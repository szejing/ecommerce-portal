import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';
import { statementParam } from '#root/server/utils/affiliate-statement';

export default defineEventHandler(async (event) => {
	setResponseHeader(event, 'Cache-Control', 'private, no-store');
	const { code } = await readBody<{ code?: string } | null>(event) ?? {};
	return signedFetch(event, Routes.Affiliates.StatementVerify(statementParam(event, 'id')), { method: 'POST', body: { code }, retry: 0 });
});
