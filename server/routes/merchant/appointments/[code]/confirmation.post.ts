import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const code = getRouterParam(event, 'code');
	if (!code) throw createError({ status: 400, message: 'Appointment code is required' });
	const { order_no } = await readBody(event);
	return signedFetch(event, `${Routes.Orders.Single(encodeURIComponent(order_no))}/resend-appointment/${encodeURIComponent(code)}`, {
		method: 'POST',
		body: {},
	});
});
