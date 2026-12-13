import { GROUP_CODE, MERCHANT, Package } from 'yeppi-common';
import { useMerchantInfoStore } from '~/stores/MerchantInfo/MerchantInfo';

export function useCanManageSponsors() {
	const store = useMerchantInfoStore();
	return computed(() => {
		const plan = store.getMerchantInfo(GROUP_CODE.INFO, MERCHANT.PACKAGE)?.getString()?.toLowerCase();
		return plan === Package.FULL || plan === Package.EVENTS;
	});
}
