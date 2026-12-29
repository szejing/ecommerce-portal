import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import { AllocationType, DiscountType, Package } from 'yeppi-common';
import { useNuxtApp, useRouter } from '#imports';
import Creation from '~/components/Form/Voucher/Creation.vue';
import Eligibility from '~/components/Form/Voucher/Eligibility.vue';
import Update from '~/components/Form/Voucher/Update.vue';
import { useAppUiStore } from '~/stores/AppUi/AppUi';
import { useDiscountStore } from '~/stores/discount/discount';
import { useVoucherStore } from '~/stores/voucher/voucher';
import { canOpenStaffPortalPath } from '~/utils/staff-portal-routes';
import type { Voucher } from '~/utils/types/voucher';

const race = { id: 'race', name: 'City Race', ticket_types: [{ id: 'adult', name: 'Adult' }] };
const voucher: Voucher = {
	code: 'RACE10', description: 'Race offer', is_disabled: false, starts_at: null, ends_at: null,
	usage_limit: null, usage_count: 0, usage_per_customer: null, created_at: '', updated_at: '',
	metadata: { reportingTag: 'winter' },
	discount: {
		code: 'RACE10', description: 'Race offer', is_disabled: false, starts_at: null, ends_at: null,
		usage_limit: null, usage_count: 0, created_at: '', updated_at: '', conditions: [],
		disc_type: DiscountType.PERCENTAGE, disc_value: 10, allocation: AllocationType.BILL, min_order_amt: 50,
	},
};

afterEach(() => {
	vi.restoreAllMocks();
	useVoucherStore().$reset();
	useDiscountStore().$reset();
	useAppUiStore().setExcludeRoutes([]);
});

it('creates a voucher for all tickets by default on Events', async () => {
	const api = useNuxtApp().$api.voucher;
	vi.spyOn(api, 'getScopeOptions').mockResolvedValue({ package: Package.EVENTS, events: [race] });
	const create = vi.spyOn(api, 'create').mockResolvedValue({ voucher });
	const goToList = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined);
	const form = await mountSuspended(Creation, { props: { allocation: AllocationType.BILL, postCreateListPath: '/marketing/vouchers/shop' } });
	try {
		useVoucherStore().new_voucher.code = 'RACE10';
		useDiscountStore().new_discount.min_order_amt = 50;
		await flushPromises();
		const eligibility = form.getComponent(Eligibility);
		expect(eligibility.text()).toContain('Event tickets');
		expect(eligibility.text()).not.toContain('Products');
		expect(eligibility.text()).not.toContain('Event merchandise');
		expect(form.text()).toContain('Any minimum spend counts only eligible items, before tax and shipping.');
		await form.get('form').trigger('submit');
		await vi.waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({
			code: 'RACE10', metadata: { scope: { event: { items: 'tickets' } } },
		})));
		await vi.waitFor(() => expect(goToList).toHaveBeenCalledWith('/marketing/vouchers/shop'));
		expect(useDiscountStore().new_discount.min_order_amt).toBeUndefined();

		useVoucherStore().new_voucher.code = 'ADULT10';
		eligibility.vm.$emit('update:modelValue', { event: { items: 'tickets', events: [{ id: race.id, ticket_type_ids: ['adult'] }] } });
		await flushPromises();
		expect(form.emitted('update:scopeDirty')?.at(-1)).toEqual([true]);
		await form.get('form').trigger('submit');
		await vi.waitFor(() => expect(goToList).toHaveBeenCalledTimes(2));
		expect(form.emitted('update:scopeDirty')?.at(-1)).toEqual([false]);
	} finally {
		form.unmount();
	}
});

it('edits legacy vouchers without rewriting metadata until eligibility changes', async () => {
	vi.spyOn(useNuxtApp().$api.voucher, 'getScopeOptions').mockResolvedValue({ package: Package.FULL, events: [race] });
	vi.spyOn(useDiscountStore(), 'fetchDiscountsForSelect').mockResolvedValue([voucher.discount]);
	const update = vi.spyOn(useVoucherStore(), 'updateVoucher').mockResolvedValue({ voucher: { ...voucher, code: '' } });
	const form = await mountSuspended(Update, { props: { voucher } });
	try {
		await flushPromises();
		expect(form.text()).toContain('No item scope is set.');
		await form.get('form').trigger('submit');
		await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1));
		expect(update.mock.calls[0]?.[1]).not.toHaveProperty('metadata');

		const eligibility = form.getComponent(Eligibility);
		eligibility.vm.$emit('update:modelValue', { commerce: ['service'], event: { items: 'both', events: [{ id: race.id, ticket_type_ids: [] }] } });
		await form.get('form').trigger('submit');
		await vi.waitFor(() => expect(eligibility.get('[role="alert"]').text()).toBe('Choose at least one ticket type'));
		expect(update).toHaveBeenCalledTimes(1);

		const scope = { commerce: ['service'] as const, event: { items: 'both' as const, events: [{ id: race.id, ticket_type_ids: ['adult'] }] } };
		update.mockResolvedValue({ voucher });
		vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined);
		eligibility.vm.$emit('update:modelValue', { ...scope, commerce: [...scope.commerce] });
		await flushPromises();
		expect(form.text()).toContain('City Race: Adult');
		await form.get('form').trigger('submit');
		await vi.waitFor(() => expect(update).toHaveBeenLastCalledWith('RACE10', expect.objectContaining({ metadata: { reportingTag: 'winter', scope } })));
		expect(form.emitted('update:dirty')?.at(-1)).toEqual([false]);
	} finally {
		form.unmount();
	}
});

it('searches event and ticket type names as the selection narrows', async () => {
	const form = await mountSuspended(Eligibility, {
		attachTo: document.body,
		props: {
			options: { package: Package.FULL, events: [{ ...race, ticket_types: [...race.ticket_types, { id: 'child', name: 'Child' }] }, { id: 'concert', name: 'Concert', ticket_types: [] }] },
			modelValue: { event: { items: 'tickets', events: [{ id: race.id, ticket_type_ids: [] }] } },
			loading: false,
		},
	});
	try {
		for (const [label, placeholder, search, included, excluded] of [
			['Choose at least one event', 'Find an event…', 'city', 'City Race', 'Concert'],
			['Choose at least one ticket type', 'Find a ticket type…', 'adult', 'Adult', 'Child'],
		] as const) {
			const field = form.findAll('label').find(item => item.text() === label);
			const trigger = form.findAll('button').find(item => item.attributes('id') === field?.attributes('for'));
			expect(trigger).toBeDefined();
			await trigger!.trigger('click');
			const input = await vi.waitFor(() => {
				const control = document.querySelector<HTMLInputElement>(`input[placeholder="${placeholder}"]`);
				expect(control).not.toBeNull();
				return control!;
			});
			input.value = search;
			input.dispatchEvent(new Event('input', { bubbles: true }));
			await vi.waitFor(() => {
				const choices = [...document.querySelectorAll('[role="option"]')].map(item => item.textContent?.trim());
				expect(choices).toContain(included);
				expect(choices).not.toContain(excluded);
			});
			input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
			await flushPromises();
		}
	} finally {
		form.unmount();
	}
});

it('retains Marketing navigation and requires Marketing grants for custom Events staff', () => {
	const ui = useAppUiStore();
	ui.setExcludeRoutes(['nav.products']);
	const links = ui.navigations.flatMap(group => group.links);
	expect(links.find(link => link.to === '/marketing')?.children?.map(link => link.to)).toEqual(expect.arrayContaining([
		'/marketing/discounts', '/marketing/vouchers/shop', '/marketing/vouchers/product',
	]));
	const grants = ['events.view', 'marketing.discounts.view', 'marketing.discounts.edit', 'marketing.shop_vouchers.view', 'marketing.shop_vouchers.edit'];
	expect(canOpenStaffPortalPath('/marketing/discounts/create', key => grants.includes(key))).toBe(true);
	expect(canOpenStaffPortalPath('/marketing/vouchers/shop/create', key => grants.includes(key))).toBe(true);
	expect(canOpenStaffPortalPath('/marketing/vouchers/product/create', key => grants.includes(key))).toBe(false);
});
