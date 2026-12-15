import type { H3Event } from 'h3';
import { getErrorResponse, isMasterLoginId, KEY } from 'yeppi-common';
import { signedFetch } from '#root/server/base_api';
import { Routes } from '#root/server/routes.server';

type TokenPair = { token: string; refresh_token: string };
const cookieOptions = { path: '/', httpOnly: true, secure: !import.meta.dev, sameSite: 'lax' } as const;
const week = 7 * 24 * 60 * 60;
const pending = new Map<string, Promise<TokenPair>>();

// Expiry is a scheduling hint only. Nest authenticates every token.
function secondsLeft(token: string) {
	try {
		const payload = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString());
		if (Number.isSafeInteger(payload.exp)) return payload.exp - Math.floor(Date.now() / 1000);
	} catch {
		// Leave unrecognised credentials to the backend.
	}
	return undefined;
}

export function portalAccessToken(event: H3Event): string | undefined {
	return event.context.portalAccessToken ?? getCookie(event, KEY.ACCESS_TOKEN);
}

function saveSession(event: H3Event, pair: TokenPair, merchantId: string) {
	if (!pair?.token || !pair.refresh_token || !merchantId) throw createError({ statusCode: 502 });
	event.context.portalAccessToken = pair.token;
	const maxAge = Math.max(1, Math.min(week, secondsLeft(pair.refresh_token) ?? week));
	setCookie(event, KEY.ACCESS_TOKEN, pair.token, { ...cookieOptions, maxAge: Math.max(1, secondsLeft(pair.token) ?? 900) });
	setCookie(event, KEY.REFRESH_TOKEN, pair.refresh_token, { ...cookieOptions, maxAge });
	setCookie(event, KEY.X_MERCHANT_ID, merchantId, { ...cookieOptions, httpOnly: false, maxAge });
}

function sessionError(err: unknown): never {
	const upstream = getErrorResponse(err);
	if (!upstream) throw createError({ statusCode: 503, statusMessage: 'Session service unavailable' });
	const { statusCode, message } = upstream;
	throw createError({ statusCode, data: { error: { statusCode, message } } });
}

export async function renewPortalSession(event: H3Event) {
	const merchant_id = getCookie(event, KEY.X_MERCHANT_ID);
	const refresh_token = getCookie(event, KEY.REFRESH_TOKEN);
	const access = portalAccessToken(event);
	if (!merchant_id || !refresh_token || (access && (secondsLeft(access) ?? Infinity) > 30)) return;

	const platform = isMasterLoginId(merchant_id);
	const key = JSON.stringify([merchant_id, refresh_token]);
	let renewal = pending.get(key);
	if (!renewal) {
		renewal = signedFetch(event, platform ? Routes.PlatformAuth.Refresh() : Routes.Auth.Refresh(), {
			method: 'POST',
			body: { merchant_id, refresh_token },
			includeMerchantId: !platform,
			includeAccessToken: false,
		}).finally(() => pending.delete(key));
		pending.set(key, renewal);
	}
	try {
		saveSession(event, await renewal, merchant_id);
	} catch (err) {
		sessionError(err);
	}
}

export async function portalAuth(event: H3Event, platform: boolean, action: 'Login' | 'Verify' | 'Logout') {
	const routes = platform ? Routes.PlatformAuth : Routes.Auth;
	const login = action === 'Login';
	const body = login ? await readBody(event) : {};
	const merchantId = login ? body?.merchant_id : getCookie(event, KEY.X_MERCHANT_ID);
	if (!login && !portalAccessToken(event)) {
		throw createError({ statusCode: 401, data: { error: { statusCode: 401, message: 'Invalid token' } } });
	}
	try {
		const result = await signedFetch(event, routes[action](), {
			method: 'POST',
			body,
			includeAccessToken: !login,
			includeMerchantId: !platform,
		});
		if (action === 'Logout') {
			if (result?.response_code === 200) {
				for (const key of [KEY.ACCESS_TOKEN, KEY.REFRESH_TOKEN, KEY.X_MERCHANT_ID]) deleteCookie(event, key, cookieOptions);
			}
			return { response_code: result?.response_code };
		}
		if (!result?.user?.id || !Array.isArray(result.exclude_routes)) throw createError({ statusCode: 502 });
		if (login) {
			saveSession(event, result, merchantId);
		} else if (!event.context.portalAccessToken) {
			// Upgrade legacy one-day browser cookies after verification, without extending expiry.
			const token = portalAccessToken(event);
			const refresh_token = getCookie(event, KEY.REFRESH_TOKEN);
			if (token && refresh_token && (secondsLeft(token) ?? 0) > 900 && secondsLeft(refresh_token)) {
				saveSession(event, { token, refresh_token }, merchantId);
			}
		}
		// Platform verification also returns tokens. Never serialize them to the browser.
		return { user: result.user, exclude_routes: result.exclude_routes };
	} catch (err) {
		sessionError(err);
	}
}
