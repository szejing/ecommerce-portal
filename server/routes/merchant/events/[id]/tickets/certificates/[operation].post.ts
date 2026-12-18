import { certificateRequest } from '#root/server/utils/certificate-request';

export default defineEventHandler((event) => {
	const operation = getRouterParam(event, 'operation');
	if (operation !== 'preflight' && operation !== 'download' && operation !== 'send') {
		throw createError({ statusCode: 404, statusMessage: 'Unknown certificate operation' });
	}
	return certificateRequest(event, operation);
});
