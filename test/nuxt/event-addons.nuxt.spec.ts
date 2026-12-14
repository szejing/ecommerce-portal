import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { useNuxtApp, useOverlay } from '#imports';
import { defineComponent } from 'vue';
import { EventAddonQuantityMode, EventAddonRequirement, EventStatus, GROUP_CODE, MERCHANT, Package, ProductStatus, ProductType } from 'yeppi-common';
import AddonsSection from '~/components/Form/Event/AddonsSection.vue';
import Creation from '~/components/Form/Event/Creation.vue';
import DetailsLayout from '~/components/Form/Event/DetailsLayout.vue';
import Update from '~/components/Form/Event/Update.vue';
import AddOnListing from '~/components/Z/Modal/Event/AddOnListing.vue';
import { useMerchantInfoStore } from '~/stores/MerchantInfo/MerchantInfo';
import { MerchantInfo } from '~/utils/types/merchant-info';

const navigate = vi.hoisted(() => vi.fn());
const requestFetch = vi.hoisted(() => vi.fn());
mockNuxtImport('navigateTo', () => navigate);
mockNuxtImport('useRequestFetch', () => () => requestFetch);

const formStubs = {
	ZInputEventDetailsSection: true,
	ZInputEventScheduleSection: true,
	ZInputEventTicketTypesSection: true,
	ZInputEventAdditionalSettingSection: true,
	FormEventReviewSummary: true,
};

const Select = defineComponent({
	props: ['modelValue', 'items', 'disabled'],
	emits: ['update:modelValue'],
	template: '<select :disabled="disabled" :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)"><option v-for="item in items" :key="item.value" :value="item.value">{{ item.label }}</option></select>',
});

describe('FormEventAddonsSection', () => {
	it('renders requirement and quantity controls, ordered add-ons, and emits move/remove/save actions', async () => {
		const wrapper = await mountSuspended(AddonsSection, {
			props: {
				requirement: EventAddonRequirement.OPTIONAL,
				quantityMode: EventAddonQuantityMode.ANY_QTY,
				cancelled: false,
				busy: false,
				addons: [
					{
						product_code: 'TEE-01',
						position: 0,
						composition: 'single',
						name: 'Event Tee',
						thumbnail_url: null,
						is_sellable: true,
						is_purchasable: true,
					},
					{
						product_code: 'PACK-01',
						position: 1,
						composition: 'fixed_combo',
						name: 'VIP Merch Pack',
						thumbnail_url: null,
						is_sellable: true,
						is_purchasable: false,
					},
				],
			},
			global: {
				stubs: {
					URadioGroup: Select,
					USelectMenu: true,
				},
			},
		});

		expect(wrapper.text()).toContain('Event Tee');
		expect(wrapper.text()).toContain('VIP Merch Pack');
		expect(wrapper.text()).toContain('Combo');
		expect(wrapper.text()).toContain('Unavailable');

		expect(wrapper.findAll('select')).toHaveLength(1);
		expect(wrapper.text()).not.toContain('Applicable ticket types');
		await wrapper.get('select').setValue(EventAddonRequirement.COMPULSORY);
		await wrapper.setProps({ requirement: EventAddonRequirement.COMPULSORY, ticketTypes: [{ id: 'vip', name: 'VIP' }] });
		expect(wrapper.text()).toContain('Applicable ticket types');
		expect(wrapper.findAll('u-select-menu-stub')).toHaveLength(2);
		const selects = wrapper.findAll('select');
		await selects[1]!.setValue(EventAddonQuantityMode.FOLLOW_TICKET_QTY);
		expect(wrapper.emitted('update:requirement')?.[0]).toEqual([EventAddonRequirement.COMPULSORY]);
		expect(wrapper.emitted('update:quantityMode')?.[0]).toEqual([EventAddonQuantityMode.FOLLOW_TICKET_QTY]);

		await wrapper.get('button[aria-label="Move Event Tee down"]').trigger('click');
		expect(wrapper.emitted('move')?.[0]).toEqual([0, 1]);

		await wrapper.get('button[aria-label="Remove VIP Merch Pack"]').trigger('click');
		expect(wrapper.emitted('remove')?.[0]).toEqual(['PACK-01']);

		const saveButton = wrapper.findAll('button').find(btn => btn.text().includes('Save merchandise'));
		expect(saveButton).toBeDefined();
		await saveButton!.trigger('click');
		expect(wrapper.emitted('save')).toHaveLength(1);

		wrapper.unmount();
	});

	it('lets the event create form own the save action', async () => {
		const wrapper = await mountSuspended(AddonsSection, {
			props: {
				requirement: EventAddonRequirement.OPTIONAL,
				quantityMode: EventAddonQuantityMode.ANY_QTY,
				addons: [],
				cancelled: false,
				busy: false,
				showSave: false,
			},
		});

		expect(wrapper.findAll('button').some(button => button.text() === 'Save merchandise')).toBe(false);
		expect(wrapper.findAll('button').find(button => button.text() === 'Add item')?.attributes('type')).toBe('button');
		wrapper.unmount();
	});

	it('can reopen the catalog picker to add another item', async () => {
		const overlay = useOverlay();
		const wrapper = await mountSuspended(AddonsSection, {
			props: {
				requirement: EventAddonRequirement.OPTIONAL,
				quantityMode: EventAddonQuantityMode.ANY_QTY,
				addons: [],
				cancelled: false,
				busy: false,
			},
		});
		const addButton = wrapper.findAll('button').find(button => button.text() === 'Add item')!;
		await addButton.trigger('click');
		const first = overlay.overlays.find(entry => entry.isOpen)!;
		overlay.close(first.id);
		overlay.unmount(first.id);
		await flushPromises();

		await addButton.trigger('click');
		const second = overlay.overlays.find(entry => entry.isOpen);
		expect(second?.id).toBeDefined();
		expect(second?.id).not.toBe(first.id);
		if (second) {
			overlay.close(second.id);
			overlay.unmount(second.id);
		}
		wrapper.unmount();
	});
});

describe('Event add-on picker', () => {
	afterEach(() => vi.restoreAllMocks());

	it('loads eligible catalog products, excludes attached codes, and returns the selected combo', async () => {
		const item = { code: 'TEE', name: 'Event Tee', updated_at: new Date(), type: ProductType.ITEM, status: ProductStatus.PUBLISHED, is_active: true };
		const comboName = `Merch Pack ${'LongUnbrokenProductName'.repeat(8)}`;
		const combo = { ...item, code: 'PACK', name: comboName, composition: 'fixed_combo' as const };
		const getMany = vi.spyOn(useNuxtApp().$api.product, 'getMany').mockResolvedValue({ 'value': [item, combo], '@odata.count': 2 });
		const wrapper = await mountSuspended(AddOnListing, {
			props: { excludeProductCodes: ['tee'] },
			global: {
				stubs: { UModal: { template: '<section><slot name="body" /><slot name="footer" /></section>' } },
			},
		});
		await flushPromises();

		expect(getMany).toHaveBeenCalledWith(expect.objectContaining({
			type_id: 1,
			$filter: 'is_active eq true and status eq \'published\'',
		}));
		expect(wrapper.text()).not.toContain('Event Tee');
		const count = wrapper.get('[role="status"][aria-atomic="true"]');
		expect(count.text()).toBe('0 selected');
		const comboButton = wrapper.findAll('button[aria-pressed]').find(button => button.text().includes('Merch Pack'));
		expect(comboButton).toBeDefined();
		await comboButton!.trigger('click');
		expect(comboButton!.attributes('aria-pressed')).toBe('true');
		expect(count.text()).toBe('1 selected');
		const checkmark = comboButton!.get('[class*="lucide:check"]');
		const name = comboButton!.findAll('span').find(span => span.text() === comboName);
		expect(name?.element).toBeDefined();
		expect(checkmark.element.compareDocumentPosition(name!.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		await comboButton!.trigger('click');
		expect(count.text()).toBe('0 selected');
		await comboButton!.trigger('click');
		await wrapper.findAll('button').find(button => button.text() === 'Add item')!.trigger('click');
		expect(wrapper.emitted('close')).toEqual([[combo]]);
		wrapper.unmount();
	});
});

describe('Add-ons in the event details form', () => {
	afterEach(() => {
		useMerchantInfoStore().$reset();
		vi.unstubAllGlobals();
		navigate.mockClear();
		requestFetch.mockReset();
	});

	it('saves optional merchandise with unlimited quantity even after a previous match selection', async () => {
		useMerchantInfoStore().merchant = [
			new MerchantInfo({ group_code: GROUP_CODE.INFO, set_code: MERCHANT.PACKAGE, set_value: Package.FULL }),
		];
		const fetch = vi.fn().mockResolvedValue({ id: 'event-1' });
		vi.stubGlobal('$fetch', fetch);
		const wrapper = await mountSuspended(Creation, { global: { stubs: formStubs } });
		Object.assign(wrapper.getComponent(DetailsLayout).props('state'), {
			name: 'Community day', starts_at: '2026-12-21T10:00', ends_at: '2026-12-21T16:00',
		});
		const addons = wrapper.get('#event-section-addons').getComponent(AddonsSection);
		addons.vm.$emit('add', { code: 'PACK', name: 'Merch Pack', composition: 'fixed_combo', status: ProductStatus.PUBLISHED, type: ProductType.ITEM });
		addons.vm.$emit('update:quantityMode', EventAddonQuantityMode.FOLLOW_TICKET_QTY);
		await wrapper.get('form').trigger('submit');
		await flushPromises();

		expect(fetch).toHaveBeenCalledExactlyOnceWith('/merchant/events', expect.objectContaining({
			method: 'POST',
			body: expect.objectContaining({
				addon_configuration: {
					addon_requirement: EventAddonRequirement.OPTIONAL,
					addon_quantity_mode: EventAddonQuantityMode.ANY_QTY,
					addons: [{ product_code: 'PACK' }],
				},
			}),
		}));
		expect(navigate).toHaveBeenCalledWith('/events/event-1');
		wrapper.unmount();
	});

	it('saves add-ons from the Details tab when editing an event', async () => {
		useMerchantInfoStore().merchant = [
			new MerchantInfo({ group_code: GROUP_CODE.INFO, set_code: MERCHANT.PACKAGE, set_value: Package.FULL }),
		];
		const event = { id: 'event-edit', name: 'Community day', status: EventStatus.DRAFT, ticket_types: [] };
		requestFetch.mockResolvedValue(event);
		const fetch = vi.fn().mockResolvedValue(event);
		vi.stubGlobal('$fetch', fetch);
		const wrapper = await mountSuspended(Update, {
			props: { eventId: event.id, activeTab: 'details' },
			global: { stubs: formStubs },
		});
		const addons = wrapper.get('#event-section-addons').getComponent(AddonsSection);
		addons.vm.$emit('add', { code: 'TEE', name: 'Event Tee', status: ProductStatus.PUBLISHED, type: ProductType.ITEM });
		await addons.findAll('button').find(button => button.text() === 'Save merchandise')!.trigger('click');
		await flushPromises();

		expect(fetch).toHaveBeenCalledExactlyOnceWith('/merchant/events/event-edit/addons', {
			method: 'PUT',
			body: {
				addon_requirement: EventAddonRequirement.OPTIONAL,
				addon_quantity_mode: EventAddonQuantityMode.ANY_QTY,
				addons: [{ product_code: 'TEE' }],
			},
		});
		expect(wrapper.findAll('[role="tab"]').map(tab => tab.text())).toEqual(['Details', 'Sponsors', 'Participants']);
		wrapper.unmount();
	});
});
