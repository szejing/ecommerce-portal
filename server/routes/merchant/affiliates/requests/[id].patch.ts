import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const id = getRouterParam(event, 'id') ?? '';
	const { decision, tier_id } = (await readBody(event)) ?? {};
	return signedFetch(event, Routes.Affiliates.RequestDecision(id), {
		method: 'PATCH',
		body: { decision, tier_id },
	});
});
