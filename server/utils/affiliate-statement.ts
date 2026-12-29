import type { H3Event } from 'h3';

export function statementParam(event: H3Event, key: 'id' | 'statementId') {
	const value = getRouterParam(event, key, { decode: true });
	if (!value || !/^[a-z0-9_-]+$/i.test(value)) {
		throw createError({ statusCode: 400, statusMessage: 'Invalid affiliate or statement ID' });
	}
	return value;
}

// Do not forward a merchant ID from client input: signedFetch can derive tenant context from the body.
export function statementFilters(source: Record<string, unknown> | null | undefined, extraKeys: string[] = []) {
	return Object.fromEntries(['category', 'event_id', 'from', 'to', ...extraKeys]
		.filter(key => Object.hasOwn(source ?? {}, key))
		.map(key => [key, source?.[key]]));
}
