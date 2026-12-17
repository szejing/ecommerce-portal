import { Routes } from '#root/server/routes.server';
import { signedFetch } from '#root/server/base_api';

export default defineEventHandler(async (event) => {
	const id = getRouterParam(event, 'id');
	if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' });
	const ticketId = getRouterParam(event, 'ticketId');
	if (!ticketId) throw createError({ statusCode: 400, statusMessage: 'Missing ticketId' });
	setHeader(event, 'Cache-Control', 'private, no-store');
	return signedFetch(event, Routes.Events.ParticipantDocuments(encodeURIComponent(id), encodeURIComponent(ticketId)), { method: 'GET' });
});
