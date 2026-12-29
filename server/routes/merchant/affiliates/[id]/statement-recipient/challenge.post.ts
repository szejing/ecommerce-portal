import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';
import { statementParam } from '#root/server/utils/affiliate-statement';

export default defineEventHandler((event) => {
	setResponseHeader(event, 'Cache-Control', 'private, no-store');
	return signedFetch(event, Routes.Affiliates.StatementChallenge(statementParam(event, 'id')), { method: 'POST', body: {}, retry: 0 });
});
