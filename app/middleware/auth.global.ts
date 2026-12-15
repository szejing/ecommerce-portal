import { canOpenStaffPortalPath, staffPortalLanding } from '~/utils/staff-portal-routes';
import { KEY } from 'yeppi-common';
import { useAuthStore } from '~/stores';
import { resolveSessionMerchantId } from '~/utils/auth/merchant-id';

const publicPaths = ['/login', '/forgot-password', '/reset-password'];

export default defineNuxtRouteMiddleware(async (to, _from) => {
	const merchantId = useCookie(KEY.X_MERCHANT_ID);
	const authStore = useAuthStore();

	if (publicPaths.includes(to.path)) {
		authStore.verificationUnavailable = false;
		return;
	}

	// Must run on server too; otherwise SSR renders the protected layout while the client redirects to /login,
	// causing hydration mismatches (e.g. UDashboardGroup shell vs auth layout).
	if (!resolveSessionMerchantId(merchantId.value)) {
		return navigateTo('/login');
	}

	// Reuse the server-verified Pinia user during hydration.
	if (!authStore.user) {
		// Hydrate the retry screen as rendered, without a second verification request.
		if (import.meta.client && useNuxtApp().isHydrating && authStore.verificationUnavailable) return;
		const result = await authStore.verify();
		authStore.verificationUnavailable = result === 'unavailable';
		if (result === 'login') return navigateTo('/login');
		if (authStore.verificationUnavailable) {
			if (import.meta.server) setResponseStatus(useRequestEvent()!, 503);
			return;
		}
		if (import.meta.client) await useAppStore().init();
	}

	if (authStore.hasCustomStaffRoles) {
		const has = authStore.canUseStaffPermission;
		if (to.path === '/') return navigateTo(staffPortalLanding(has));
		if (!canOpenStaffPortalPath(to.path, has)) {
			throw createError({ statusCode: 403, statusMessage: 'Forbidden' });
		}
	}
});
