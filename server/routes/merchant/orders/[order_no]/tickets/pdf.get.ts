import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const order_no = getRouterParams(event).order_no;
	if (!order_no) throw createError({ statusCode: 400, statusMessage: 'Order No is required' });
	setHeader(event, 'Cache-Control', 'private, no-store');
	const pdf = await signedFetch(event, Routes.Orders.TicketsPdf(order_no), { responseType: 'blob', retry: 0 });
	setHeader(event, 'Content-Type', 'application/pdf');
	setHeader(event, 'Content-Disposition', `attachment; filename="Tickets-${order_no}.pdf"`);
	return pdf;
});
