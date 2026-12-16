import { Routes } from '#root/server/routes.server';
import { signedFetch } from '#root/server/base_api';

export default defineEventHandler(async (event) => {
	const id = encodeURIComponent(getRouterParam(event, 'id') || '');
	const ticketId = encodeURIComponent(getRouterParam(event, 'ticketId') || '');
	setHeader(event, 'Cache-Control', 'private, no-store');
	return signedFetch(event, Routes.Events.ParticipantDocuments(id, ticketId), { method: 'GET' });
});
