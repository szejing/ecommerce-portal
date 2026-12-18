import { flushPromises } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { GROUP_CODE, MERCHANT, Package } from 'yeppi-common';
import { useMerchantInfoStore } from '~/stores/MerchantInfo/MerchantInfo';
import { MerchantInfo } from '~/utils/types/merchant-info';
import TicketSales from '~/pages/analytics/sales/tickets.vue';

afterEach(() => {
	vi.unstubAllGlobals();
	useMerchantInfoStore().merchant = [];
});

it('keeps ticket sales totals scoped to the selected currency and search', async () => {
	useMerchantInfoStore().merchant = [new MerchantInfo({ group_code: GROUP_CODE.INFO, set_code: MERCHANT.PACKAGE, set_value: Package.EVENTS })];
	const ticket = { event_name: 'Festival', ticket_type: 'VIP', currency_code: 'MYR', sold: 3, refunded: 1, sales: 10.01, refunds: 3.34, net: 6.67 };
	vi.stubGlobal('$fetch', vi.fn().mockResolvedValue({ rows: [
		ticket,
		{ ...ticket, ticket_type: 'Standard', net: 10, sales: 10, refunds: 0, refunded: 0 },
		{ ...ticket, currency_code: 'USD', net: 88, sales: 88, refunds: 0, refunded: 0 },
	] }));
	const wrapper = await mountSuspended(TicketSales, {
		global: { stubs: { ZPagePanel: { template: '<div><slot /></div>' }, ZDateRange: true, USelect: { template: '<button id="currency" @click="$emit(\'update:modelValue\', \'USD\')" />' } } },
	});
	await flushPromises();
	expect(wrapper.get('dl').text()).toContain('16.67');
	await wrapper.get('input').setValue('VIP');
	expect(wrapper.get('dl').text()).toContain('6.67');
	expect(wrapper.text()).not.toContain('Standard');
	await wrapper.get('#currency').trigger('click');
	expect(wrapper.get('dl').text()).toContain('88.00');
	wrapper.unmount();
});
