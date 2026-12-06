import { describe, expect, it } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { defineComponent } from 'vue';
import { EventAddonQuantityMode, EventAddonRequirement } from 'yeppi-common';
import AddonsSection from '~/components/Form/Event/AddonsSection.vue';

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
					USelect: Select,
				},
			},
		});

		expect(wrapper.text()).toContain('Event Tee');
		expect(wrapper.text()).toContain('VIP Merch Pack');
		expect(wrapper.text()).toContain('Combo');
		expect(wrapper.text()).toContain('Unavailable');

		const selects = wrapper.findAll('select');
		await selects[0]!.setValue(EventAddonRequirement.COMPULSORY);
		await selects[1]!.setValue(EventAddonQuantityMode.FOLLOW_TICKET_QTY);
		expect(wrapper.emitted('update:requirement')?.[0]).toEqual([EventAddonRequirement.COMPULSORY]);
		expect(wrapper.emitted('update:quantityMode')?.[0]).toEqual([EventAddonQuantityMode.FOLLOW_TICKET_QTY]);

		await wrapper.get('button[aria-label="Move Event Tee down"]').trigger('click');
		expect(wrapper.emitted('move')?.[0]).toEqual([0, 1]);

		await wrapper.get('button[aria-label="Remove VIP Merch Pack"]').trigger('click');
		expect(wrapper.emitted('remove')?.[0]).toEqual(['PACK-01']);

		const saveButton = wrapper.findAll('button').find(btn => btn.text().includes('Save add-ons'));
		expect(saveButton).toBeDefined();
		await saveButton!.trigger('click');
		expect(wrapper.emitted('save')).toHaveLength(1);

		wrapper.unmount();
	});
});
