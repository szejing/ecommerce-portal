import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';
import type { EventAffiliateAssignmentReq } from '~/repository/modules/affiliate/request/event-affiliate.req';

export default defineEventHandler(async (event) => {
	const id = getRouterParam(event, 'id', { decode: true });
	const affiliateId = getRouterParam(event, 'affiliateId', { decode: true });
	if (!id || !affiliateId) throw createError({ statusCode: 400, statusMessage: 'Event and affiliate IDs are required' });
	// Tenant context comes from the staff session, not the assignment body.
	const { rate, scope, is_active } = (await readBody<Partial<EventAffiliateAssignmentReq>>(event)) ?? {};
	return signedFetch(event, Routes.Events.Affiliate(encodeURIComponent(id), encodeURIComponent(affiliateId)), {
		method: 'PUT', body: { rate, scope, is_active },
	});
});
