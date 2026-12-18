import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

export default defineEventHandler(async (event) => {
	const id = encodeURIComponent(getRouterParam(event, 'id') || '');
	const detail = await signedFetch(event, Routes.Events.Detail(id));
	if (!detail.policy_url) throw createError({ statusCode: 404, statusMessage: 'No event policy' });

	// Spaces serves policies as attachments. Only proxy the saved event document.
	const url = new URL(detail.policy_url);
	if (url.protocol !== 'https:' || !url.hostname.endsWith('.cdn.digitaloceanspaces.com') || !url.pathname.includes(`/event-policies/${id}/`)) {
		throw createError({ statusCode: 502, statusMessage: 'Invalid policy location' });
	}
	const pdf = await $fetch<Blob>(url.href, { responseType: 'blob', redirect: 'error', retry: 0 });
	setHeader(event, 'Cache-Control', 'private, no-store');
	setHeader(event, 'Content-Type', 'application/pdf');
	setHeader(event, 'Content-Disposition', 'inline; filename="event-policy.pdf"');
	return pdf;
});
