import { canOpenStaffPortalPath, staffPortalLanding } from '~/utils/staff-portal-routes';
import { KEY } from 'yeppi-common';
import { useAuthStore } from '~/stores';
import { resolveSessionMerchantId } from '~/utils/auth/merchant-id';

const publicPaths = ['/login', '/forgot-password', '/reset-password'];

export default defineNuxtRouteMiddleware(async (to, _from) => {
	const merchantId = useCookie(KEY.X_MERCHANT_ID);

	if (publicPaths.includes(to.path)) {
		return;
	}

	// Must run on server too; otherwise SSR renders the protected layout while the client redirects to /login,
	// causing hydration mismatches (e.g. UDashboardGroup shell vs auth layout).
	if (!resolveSessionMerchantId(merchantId.value)) {
		return navigateTo('/login');
	}

	// Reuse the server-verified Pinia user during hydration.
	const authStore = useAuthStore();
	if (!authStore.user) {
		const result = await authStore.verify();
		if (result === 'login') return navigateTo('/login');
		if (result === 'unavailable') {
			throw createError({ statusCode: 503, statusMessage: 'Session verification unavailable', fatal: true });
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
