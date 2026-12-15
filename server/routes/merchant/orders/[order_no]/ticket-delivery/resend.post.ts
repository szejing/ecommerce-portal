import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const order_no = getRouterParams(event).order_no;
	if (!order_no) throw createError({ statusCode: 400, statusMessage: 'Order No is required' });
	setHeader(event, 'Cache-Control', 'private, no-store');
	const { request_id, email } = await readBody<{ request_id: string; email?: string }>(event);
	return signedFetch(event, Routes.Orders.ResendTickets(order_no), { method: 'POST', body: { request_id, email } });
});
