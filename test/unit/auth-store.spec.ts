import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KEY } from 'yeppi-common';
import { createPinia, setActivePinia } from 'pinia';

const appInit = vi.fn();
const setExcludeRoutes = vi.fn();
const showToast = vi.fn();

(globalThis as unknown as { ICONS: Record<string, string> }).ICONS = new Proxy(
	{},
	{
		get: (_target, key) => String(key),
	},
) as Record<string, string>;

vi.mock('../../app/stores/App', () => ({
	useAppStore: () => ({
		init: appInit,
	}),
}));

vi.mock('~/stores/App', () => ({
	useAppStore: () => ({
		init: appInit,
	}),
}));

vi.mock('../../app/stores/AppUi/AppUi', () => ({
	useAppUiStore: () => ({
		setExcludeRoutes,
		showToast,
	}),
}));

vi.mock('~/stores/AppUi/AppUi', () => ({
	useAppUiStore: () => ({
		setExcludeRoutes,
		showToast,
	}),
}));

vi.mock('../../app/utils/auth/merchant-id', () => ({
	normalizeMerchantId: (value: string) => value,
	ensureMerchantIdCookie: vi.fn(),
	resolveSessionMerchantId: vi.fn((value: string | null | undefined) => value?.trim() ?? ''),
	writeWmidToStorage: vi.fn(),
}));

vi.mock('~/utils/auth/merchant-id', () => ({
	normalizeMerchantId: (value: string) => value,
	ensureMerchantIdCookie: vi.fn(),
	resolveSessionMerchantId: vi.fn((value: string | null | undefined) => value?.trim() ?? ''),
	writeWmidToStorage: vi.fn(),
}));

describe('useAuthStore', () => {
	let useAuthStore: typeof import('../../app/stores/Auth/Auth').useAuthStore;

	const apiMock = {
		auth: {
			heartbeat: vi.fn(),
			login: vi.fn(),
			verify: vi.fn(),
			logout: vi.fn(),
		},
	};

	beforeEach(async () => {
		setActivePinia(createPinia());
		vi.clearAllMocks();

		(globalThis as unknown as { useNuxtApp: () => unknown }).useNuxtApp = () => ({ $api: apiMock }) as unknown;
		(globalThis as unknown as { useCookie: (key: string) => { value: string | null } }).useCookie = () => ({ value: null });
		({ useAuthStore } = await import('../../app/stores/Auth/Auth'));
	});

	it('logs in without checking heartbeat during submit', async () => {
		const calls: string[] = [];
		apiMock.auth.heartbeat.mockImplementation(async () => {
			calls.push('heartbeat');
			return { status: 'ok' };
		});
		apiMock.auth.login.mockImplementation(async () => {
			calls.push('login');
			return {
				token: 'token',
				refresh_token: 'refresh',
				user: { id: 'u1' },
				exclude_routes: [],
			};
		});

		const store = useAuthStore();
		const success = await store.login('M1', 'user@example.com', 'secret');

		expect(success).toBe(true);
		expect(calls).toEqual(['login']);
	});

	it('shows a server unreachable error when heartbeat check fails', async () => {
		apiMock.auth.heartbeat.mockRejectedValue(new Error('fetch failed'));

		const store = useAuthStore();
		const success = await store.checkHeartbeat();

		expect(success).toBe(false);
		expect(store.serverReachabilityError).toBe(true);
		expect(apiMock.auth.login).not.toHaveBeenCalled();
		expect(showToast).toHaveBeenCalledWith(
			expect.objectContaining({
				color: 'error',
				title: 'Unable to reach server',
				description: 'Please check your connection or try again later.',
			}),
		);
	});

	it('toasts only once while heartbeat keeps failing', async () => {
		apiMock.auth.heartbeat.mockRejectedValue(new Error('fetch failed'));

		const store = useAuthStore();
		await store.checkHeartbeat();
		await store.checkHeartbeat();
		await store.checkHeartbeat();

		expect(store.serverReachabilityError).toBe(true);
		expect(showToast).toHaveBeenCalledTimes(1);
	});

	it('clears server reachability error after a successful heartbeat', async () => {
		apiMock.auth.heartbeat.mockRejectedValueOnce(new Error('fetch failed')).mockResolvedValueOnce({ status: 'ok' });

		const store = useAuthStore();
		await store.checkHeartbeat();
		expect(store.serverReachabilityError).toBe(true);

		const success = await store.checkHeartbeat();
		expect(success).toBe(true);
		expect(store.serverReachabilityError).toBe(false);
	});

	describe('session verification', () => {
		const access = { value: 'token' };
		const refresh = { value: 'refresh' };
		const merchant = { value: 'M1' };

		beforeEach(() => {
			access.value = 'token';
			refresh.value = 'refresh';
			merchant.value = 'M1';
			vi.stubGlobal('useCookie', (key: string) => {
				if (key === KEY.ACCESS_TOKEN) return access;
				if (key === KEY.REFRESH_TOKEN) return refresh;
				return merchant;
			});
		});

		it('leaves cookie management to Nitro on logout', async () => {
			apiMock.auth.logout.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ response_code: 200 });
			const store = useAuthStore();
			expect(await store.logout()).toBe(false);
			expect(access.value).toBe('token');
			expect(await store.logout()).toBe(true);
			expect([access.value, refresh.value, merchant.value]).toEqual(['token', 'refresh', 'M1']);
		});

		it('keeps the original session if a different login fails', async () => {
			apiMock.auth.login.mockRejectedValueOnce(new Error('offline'));
			expect(await useAuthStore().login('M2', 'user@example.com', 'secret')).toBe(false);
			expect([access.value, refresh.value, merchant.value]).toEqual(['token', 'refresh', 'M1']);
		});

		it.each([new Error('offline'), { statusCode: 503 }, { statusCode: 401, message: 'database unavailable' }])(
			'preserves shared cookies after %o and retries',
			async (error) => {
				apiMock.auth.verify.mockRejectedValueOnce(error).mockResolvedValueOnce({ user: { id: 'u1' }, exclude_routes: [] });
				const store = useAuthStore();
				expect(await store.verify()).toBe('unavailable');
				expect([access.value, refresh.value, merchant.value]).toEqual(['token', 'refresh', 'M1']);
				expect(await store.verify()).toBe('verified');
			},
		);

		it('blocks malformed responses without deleting the session', async () => {
			apiMock.auth.verify.mockResolvedValueOnce({});
			expect(await useAuthStore().verify()).toBe('unavailable');
			expect(access.value).toBe('token');
		});

		it.each(['jwt expired', 'Token expired', 'Invalid refresh token', 'Invalid or expired refresh token'])('requires login when renewal cannot continue (%s)', async (message) => {
			apiMock.auth.verify.mockRejectedValueOnce({ statusCode: 401, message });
			expect(await useAuthStore().verify()).toBe('login');
			expect([access.value, refresh.value, merchant.value]).toEqual(['token', 'refresh', 'M1']);
		});

		it('requires login on revocation while retaining cookies', async () => {
			apiMock.auth.verify.mockRejectedValueOnce({ statusCode: 401, message: 'Invalid token' });
			expect(await useAuthStore().verify()).toBe('login');
			expect(access.value).toBe('token');
		});
	});
});
