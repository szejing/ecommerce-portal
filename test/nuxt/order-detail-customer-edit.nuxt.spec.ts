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

async function openEditor(wrapper: Awaited<ReturnType<typeof openCustomer>>) {
	await wrapper.get('[aria-label="Edit customer"]').trigger('click');
	const body = new DOMWrapper(document.body);
	await vi.waitFor(() => expect(body.find('#update-order-customer').exists()).toBe(true));
	return body.get('#update-order-customer');
}

async function editName(wrapper: Awaited<ReturnType<typeof openCustomer>>) {
	const form = await openEditor(wrapper);
	await form.get('input[autocomplete="name"]').setValue('Edited Name');
	return form;
}

const dialCodePicker = '[aria-label="Dial code"]';

async function selectSingapore(form: Awaited<ReturnType<typeof openEditor>>) {
	await form.get(dialCodePicker).trigger('click');
	const body = new DOMWrapper(document.body);
	await vi.waitFor(() => expect(body.find('input[placeholder="Search..."]').exists()).toBe(true));
	await body.get('input[placeholder="Search..."]').setValue('Singapore');
	const option = await vi.waitFor(() => {
		const options = body.findAll('[role="option"]');
		expect(options.map((item) => item.text())).toEqual(['🇸🇬Singapore (+65)']);
		return options[0]!;
	});
	await option.trigger('click');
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

	it.each([
		['60', '+60'], ['+60', '+60'], [undefined, '—'], [null, '—'], ['999', '—'], ['legacy', '—'],
	])('shows a saved dial code of %s as %s and omits it on other edits', async (dial_code, expected) => {
		const saved = { ...customer, dial_code } as CustomerModel;
		const update = vi.spyOn(useNuxtApp().$api.order, 'updateCustomer').mockResolvedValue({
			order: { order_no: 'O1', customer: { ...saved, name: 'Edited Name' } } as OrderHistory,
		});
		const form = await editName(await openCustomer(saved, false));
		expect(form.get(dialCodePicker).text()).toContain(expected);
		await form.trigger('submit');
		await vi.waitFor(() => expect(update.mock.calls[0]).toStrictEqual(['O1', contactPatch]));
		await vi.waitFor(() => expect(document.querySelector('#update-order-customer')).toBeNull());
	});

	it('saves a searched dial code on addressless pickup and reopens with the confirmed code', async () => {
		const { shipping_address: _shipping, billing_address: _billing, ...contactOnly } = customer;
		const pickup = { ...contactOnly, phone_no: '91234567' } as CustomerModel;
		const update = vi.spyOn(useNuxtApp().$api.order, 'updateCustomer').mockResolvedValue({
			order: { order_no: 'O1', customer: { ...pickup, dial_code: '65' } } as OrderHistory,
		});
		const wrapper = await openCustomer(pickup, false);
		const form = await openEditor(wrapper);
		await selectSingapore(form);
		await form.trigger('submit');
		await vi.waitFor(() => expect(update.mock.calls[0]).toStrictEqual(['O1', {
			...contactPatch, name: pickup.name, phone_no: pickup.phone_no, dial_code: '65',
		}]));
		await vi.waitFor(() => expect(document.querySelector('#update-order-customer')).toBeNull());
		expect((await openEditor(wrapper)).get(dialCodePicker).text()).toContain('+65');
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

	it('sends the displayed dial code with a phone-only edit', async () => {
	const message = 'Phone number does not match the selected dial code';
	const update = vi.spyOn(useNuxtApp().$api.order, 'updateCustomer').mockRejectedValue({ message, metadata: { field: 'phone_no' } });
	const form = await openEditor(await openCustomer(customer, false));
	const phoneInput = form.get('input[type="tel"]');
	await phoneInput.setValue('+65 9123 4567');
	await form.trigger('submit');
	await vi.waitFor(() => expect(update.mock.calls[0]).toStrictEqual(['O1', {
		...contactPatch, name: customer.name, phone_no: '+65 9123 4567', dial_code: '60',
	}]));
	await vi.waitFor(() => expect(phoneInput.attributes('aria-invalid')).toBe('true'));
	expect(document.getElementById(phoneInput.attributes('aria-describedby')!)?.textContent).toBe(message);
	expect(form.get(dialCodePicker).text()).toContain('+60');
});

it('shows the PATCH phone error without losing the draft or selection', async () => {
		const message = 'Phone number does not match the selected dial code';
		const update = vi.spyOn(useNuxtApp().$api.order, 'updateCustomer').mockRejectedValue({ message, metadata: { field: 'phone_no' } });
		const wrapper = await openCustomer(customer, true);
		const form = await editName(wrapper);
		await selectSingapore(form);
		await form.get('input[type="tel"]').setValue('+60 12-345 6789');
		await form.trigger('submit');
		await vi.waitFor(() => expect(update).toHaveBeenCalledOnce());
		await flushPromises();
		expect(document.querySelector<HTMLInputElement>('#update-order-customer input[autocomplete="name"]')?.value).toBe('Edited Name');
		expect(form.get(dialCodePicker).text()).toContain('+65');
		const phoneInput = form.get('input[type="tel"]');
		expect((phoneInput.element as HTMLInputElement).value).toBe('+60 12-345 6789');
		expect(phoneInput.attributes('aria-invalid')).toBe('true');
		expect(document.getElementById(phoneInput.attributes('aria-describedby')!)?.textContent).toBe(message);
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
