import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { DOMWrapper, enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { UApp } from '#components';
import { useNuxtApp } from '#imports';
import OrderDetailCustomer from '~/components/Z/Section/Order/Detail/Customer.vue';
import { useDataStore } from '~/stores/Data/Data';
import { useOrderStore } from '~/stores/Order/Order';
import type { CustomerModel } from '~/utils/models/customer.model';
import type { OrderHistory } from '~/utils/types/order-history';

enableAutoUnmount(afterEach);

const address = { address1: '1 Fixture Street', city: 'Fixture City', postal_code: '50000', state: 'Fixture State', country_code: 'MY' };
const customer: CustomerModel = {
	customer_no: 'C1', name: 'Before Edit', email_address: 'guest@example.test', phone_no: '123456789', dial_code: '+60', ref_no1: 'LEGACY-REF',
	shipping_address: address, billing_address: address,
};
const contactPatch = { customer_no: 'C1', name: 'Edited Name', email_address: 'guest@example.test', phone_no: '123456789' };

async function openCustomer(customer: CustomerModel, showAddresses: boolean, ownerType: 'order' | 'sale' = 'order', showSection = ref(true)) {
	const store = useOrderStore();
	const record = { order_no: 'O1', type: ownerType, customer } as OrderHistory;
	const api = useNuxtApp().$api;
	vi.spyOn(useDataStore(), 'getCountries').mockResolvedValue(undefined);
	vi.spyOn(api.order, 'getOrderByOrderNo').mockResolvedValue({ order: record });
	vi.spyOn(api.sale, 'getBillDetailsByOrderNo').mockResolvedValue({ bill: record });
	await store.open('O1', ownerType);
	return await mountSuspended(defineComponent({
		setup: () => () => h(UApp, null, {
			default: () => showSection.value ? h(OrderDetailCustomer, { customer: store.current?.customer, showAddresses, orderNo: 'O1', ownerType }) : null,
		}),
	}), { attachTo: document.body });
}

async function editName(wrapper: Awaited<ReturnType<typeof openCustomer>>) {
	await wrapper.get('[aria-label="Edit customer"]').trigger('click');
	const body = new DOMWrapper(document.body);
	await vi.waitFor(() => expect(body.find('#update-order-customer').exists()).toBe(true));
	const form = body.get('#update-order-customer');
	await form.get('input[autocomplete="name"]').setValue('Edited Name');
	return form;
}

describe('Edit order customer', () => {
	afterEach(() => {
		useOrderStore().closeSession();
		vi.restoreAllMocks();
	});

	it.each([
		['addressless pickup', { shipping_address: undefined, billing_address: null }, false],
		['pickup with hidden addresses', {}, false],
		['delivery with missing billing', { billing_address: undefined }, true],
		['delivery with legacy billing', { billing_address: { ...address, postal_code: null } }, true],
	] as const)('saves a contact-only edit for %s without sending address snapshots', async (_label, addresses, showAddresses) => {
		const saved = { ...customer, ...addresses } as CustomerModel;
		const update = vi.spyOn(useNuxtApp().$api.order, 'updateCustomer').mockResolvedValue({
			order: { order_no: 'O1', customer: { ...saved, name: 'Edited Name' } } as OrderHistory,
		});
		const wrapper = await openCustomer(saved, showAddresses);
		const form = await editName(wrapper);
		if (!showAddresses) expect(form.find('input[placeholder="City"]').exists()).toBe(false);
		await form.trigger('submit');
		await vi.waitFor(() => expect(update).toHaveBeenCalledWith('O1', contactPatch));
		await vi.waitFor(() => expect(wrapper.text()).toContain('Edited Name'));
		await vi.waitFor(() => expect(document.querySelector('#update-order-customer')).toBeNull());
	});

	it('updates a delivery address and clears its optional line without resending billing', async () => {
		const update = vi.spyOn(useNuxtApp().$api.order, 'updateCustomer').mockResolvedValue({ order: { order_no: 'O1', customer } as OrderHistory });
		const form = await editName(await openCustomer({ ...customer, shipping_address: { ...address, address2: 'Suite 2' } }, true));
		await form.get('input[placeholder="Address 1"]').setValue('2 Fixture Street');
		await form.get('input[placeholder="Address 2"]').setValue('');
		await form.trigger('submit');
		await vi.waitFor(() => expect(update).toHaveBeenCalledWith('O1', {
			...contactPatch, shipping_address: { ...address, address1: '2 Fixture Street', address2: '' },
		}));
	});

	it('keeps the draft visible after a rejected PATCH', async () => {
		const update = vi.spyOn(useNuxtApp().$api.order, 'updateCustomer').mockRejectedValue({ message: 'Customer update rejected' });
		const wrapper = await openCustomer(customer, true);
		await (await editName(wrapper)).trigger('submit');
		await vi.waitFor(() => expect(update).toHaveBeenCalledOnce());
		await flushPromises();
		expect(document.querySelector<HTMLInputElement>('#update-order-customer input[autocomplete="name"]')?.value).toBe('Edited Name');
		expect(wrapper.text()).toContain('Before Edit');
	});

	it('shows validation on an address field cleared by the editor', async () => {
		const update = vi.spyOn(useNuxtApp().$api.order, 'updateCustomer');
		const form = await editName(await openCustomer(customer, true));
		const addressInput = form.get('input[placeholder="Address 1"]');
		await addressInput.setValue('');
		await form.trigger('submit');
		await vi.waitFor(() => expect(addressInput.attributes('aria-invalid')).toBe('true'));
		expect(update).not.toHaveBeenCalled();
	});

	it('offers no customer edit on sale detail', async () => {
		const wrapper = await openCustomer(customer, true, 'sale');
		expect(wrapper.find('[aria-label="Edit customer"]').exists()).toBe(false);
	});

	it('discards the draft when leaving and reopening the same order under the app overlay', async () => {
		const showSection = ref(true);
		const store = useOrderStore();
		const update = vi.spyOn(useNuxtApp().$api.order, 'updateCustomer').mockResolvedValue({
			order: { order_no: 'O1', customer } as OrderHistory,
		});
		const wrapper = await openCustomer(customer, false, 'order', showSection);
		const oldDraft = await editName(wrapper);

		store.closeSession();
		showSection.value = false;
		await nextTick();
		await store.open('O1', 'order');
		showSection.value = true;
		await oldDraft.trigger('submit');
		await vi.waitFor(() => expect(document.querySelector('#update-order-customer')).toBeNull());
		expect(update).not.toHaveBeenCalled();

		await wrapper.get('[aria-label="Edit customer"]').trigger('click');
		await vi.waitFor(() => {
			expect(document.querySelector<HTMLInputElement>('#update-order-customer input[autocomplete="name"]')?.value).toBe('Before Edit');
		});
	});
});
