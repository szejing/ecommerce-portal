import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';
import { statementFilters } from '#root/server/utils/affiliate-statement';

export default defineEventHandler((event) => {
	setResponseHeader(event, 'Cache-Control', 'private, no-store');
	return signedFetch(event, Routes.Affiliates.CommissionReport(), { method: 'GET', query: statementFilters(getQuery(event), ['affiliate_id', 'page', 'page_size']) });
});
