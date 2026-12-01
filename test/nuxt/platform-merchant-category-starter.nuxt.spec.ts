import { describe, expect, it } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { UButton, UCheckbox } from '#components';
import PlatformMerchantCreate from '~/components/Z/Modal/PlatformMerchant/Create.vue';

describe('merchant category starter', () => {
	it('only applies the industry starter when staff opt in', async () => {
		const wrapper = await mountSuspended(PlatformMerchantCreate, {
			global: { stubs: { UModal: { template: '<section><slot name="body" /><slot name="footer" /></section>' } } },
		});
		const save = wrapper.findAllComponents(UButton).find(button => button.text() === 'Save');
		expect(save).toBeDefined();
		await save!.trigger('click');
		expect(wrapper.emitted('create')?.[0]?.[0]).toMatchObject({ apply_industry_category_starter: false });

		const optIn = wrapper.getComponent(UCheckbox);
		optIn.vm.$emit('update:modelValue', true);
		await save!.trigger('click');
		expect(wrapper.emitted('create')?.[1]?.[0]).toMatchObject({
			industry: 'automotive',
			apply_industry_category_starter: true,
		});
		wrapper.unmount();
	});
});
