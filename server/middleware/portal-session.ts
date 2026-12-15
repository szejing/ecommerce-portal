import { renewPortalSession } from '#root/server/utils/portal-session';

export default defineEventHandler(async (event) => {
	const path = event.path.split('?')[0]!;
	if (!/^\/(merchant|platform)\//.test(path)) return;
	if (event.method === 'OPTIONS') return;
	if (!['GET', 'HEAD'].includes(event.method)) {
		const site = getHeader(event, 'sec-fetch-site');
		if (site && site !== 'same-origin' && site !== 'none') throw createError({ statusCode: 403 });
	}
	if (path.includes('/auth/')) setResponseHeader(event, 'cache-control', 'private, no-store');
	if (/\/auth\/(login|password-reset)|\/heartbeat/.test(path)) return;
	await renewPortalSession(event);
});
