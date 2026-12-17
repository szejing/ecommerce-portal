import { useAuthStore } from '~/stores/Auth/Auth';
import { useAppUiStore } from '~/stores/AppUi/AppUi';
import { GROUP_CODE, MERCHANT, Package } from 'yeppi-common';
import { useMerchantInfoStore } from '~/stores/MerchantInfo/MerchantInfo';

export function useEventPlan() {
	const auth = useAuthStore();
	const ui = useAppUiStore();
	const store = useMerchantInfoStore();
	return computed(() => {
		// Staff sessions receive package exclusions at login and skip store profile loading.
		if (auth.hasCustomStaffRoles) {
			if (!auth.canUseStaffPermission('events.view') || ui.excludeRoutes.includes('nav.events')) return;
			return ui.excludeRoutes.includes('nav.products') ? Package.EVENTS : Package.FULL;
		}
		return store.getMerchantInfo(GROUP_CODE.INFO, MERCHANT.PACKAGE)?.getString()?.toLowerCase();
	});
}

export function useCanManageSponsors() {
	const eventPlan = useEventPlan();
	return computed(() => {
		const plan = eventPlan.value;
		return plan === Package.FULL || plan === Package.EVENTS;
	});
}
