import { EventAddonQuantityMode, EventAddonRequirement, GROUP_CODE, MERCHANT, Package } from 'yeppi-common';
import { useMerchantInfoStore } from '~/stores/MerchantInfo/MerchantInfo';
import {
	eventAddonsSavePayload,
	isEligibleEventAddonProduct,
	isEventAddonProductPurchasable,
	moveEventAddon,
	type EventAddonRow,
	type MerchantEvent,
} from '~/utils/event-form';
import type { Product } from '~/utils/types/product';

type SavedAddons = Pick<MerchantEvent, 'addon_requirement' | 'addon_quantity_mode' | 'addons'>;

export function useEventAddons(event?: SavedAddons | null) {
	const merchantInfoStore = useMerchantInfoStore();
	const isFullPackage = computed(
		() => merchantInfoStore.getMerchantInfo(GROUP_CODE.INFO, MERCHANT.PACKAGE)?.getString()?.toLowerCase() === Package.FULL,
	);
	const addonRequirement = ref(event?.addon_requirement ?? EventAddonRequirement.OPTIONAL);
	const addonQuantityMode = ref(event?.addon_quantity_mode ?? EventAddonQuantityMode.ANY_QTY);
	const addonRows = ref<EventAddonRow[]>((event?.addons ?? []).map(row => ({ ...row })));

	function applyAddons(saved: SavedAddons) {
		addonRequirement.value = saved.addon_requirement ?? EventAddonRequirement.OPTIONAL;
		addonQuantityMode.value = saved.addon_quantity_mode ?? EventAddonQuantityMode.ANY_QTY;
		addonRows.value = (saved.addons ?? []).map(row => ({ ...row }));
	}

	function addAddon(product: Product) {
		const excludedCodes = new Set(addonRows.value.map(row => row.product_code.toUpperCase()));
		if (!product.code || !isEligibleEventAddonProduct(product, excludedCodes)) return;
		addonRows.value.push({
			product_code: product.code,
			position: addonRows.value.length,
			composition: product.composition === 'fixed_combo' ? 'fixed_combo' : 'single',
			name: product.name ?? product.code,
			slug: product.slug,
			thumbnail_url: product.thumbnail?.url ?? null,
			is_sellable: true,
			is_purchasable: isEventAddonProductPurchasable(product),
		});
	}

	function assignAddon(code: string, ids: string[]) {
		const row = addonRows.value.find(item => item.product_code === code);
		if (row) row.ticket_type_ids = ids;
	}

	function reorderAddon(index: number, direction: -1 | 1) {
		addonRows.value = moveEventAddon(addonRows.value, index, direction).map((row, position) => ({ ...row, position }));
	}

	function removeAddon(productCode: string) {
		addonRows.value = addonRows.value
			.filter(row => row.product_code !== productCode)
			.map((row, position) => ({ ...row, position }));
	}

	function addonsPayload() {
		return eventAddonsSavePayload(addonRequirement.value, addonQuantityMode.value, addonRows.value);
	}

	return { isFullPackage, addonRequirement, addonQuantityMode, addonRows, applyAddons, addAddon, assignAddon, reorderAddon, removeAddon, addonsPayload };
}
