import { flushPromises } from '@vue/test-utils';
import { useNuxtApp } from '#imports';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { GROUP_CODE, MERCHANT, Package } from 'yeppi-common';
import { useMerchantInfoStore } from '~/stores/MerchantInfo/MerchantInfo';
import { MerchantInfo } from '~/utils/types/merchant-info';
import { useCanManageSponsors } from '~/composables/useCanManageSponsors';
import SponsorEditor from '~/components/Form/Event/SponsorEditor.vue';

describe('event sponsors', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('limits sponsor management to Events and Full', () => {
		const store = useMerchantInfoStore();
		const allowed = useCanManageSponsors();
		for (const plan of [Package.ECOMMERCE, Package.EVENTS, Package.FULL, 'unknown']) {
			store.merchant = [new MerchantInfo({ group_code: GROUP_CODE.INFO, set_code: MERCHANT.PACKAGE, set_value: plan })];
			expect(allowed.value).toBe(plan === Package.EVENTS || plan === Package.FULL);
		}
		store.merchant = [];
		expect(allowed.value).toBe(false);
	});

	it('leaves organizer blank and offers separate image and banner uploads', async () => {
		const wrapper = await mountSuspended(SponsorEditor, {
			global: { stubs: { UModal: { template: '<div><slot name="body" /><slot name="footer" /></div>' }, UFileUpload: true } },
		});
		expect(wrapper.findAll('u-file-upload-stub')).toHaveLength(2);
		expect(wrapper.get<HTMLInputElement>('input:disabled').element.value).toBe('');
		expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined();
	});

	it('uploads both images and submits their distinct URLs without an organizer', async () => {
		const upload = vi.spyOn(useNuxtApp().$api.image, 'upload')
			.mockResolvedValueOnce({ image: { url: 'https://example.org/logo.webp' } } as never)
			.mockResolvedValueOnce({ image: { url: 'https://example.org/banner.webp' } } as never);
		const save = vi.fn().mockResolvedValue({ id: 's1' });
		vi.stubGlobal('$fetch', save);
		const wrapper = await mountSuspended(SponsorEditor, {
			global: { stubs: { UModal: { template: '<div><slot name="body" /><slot name="footer" /></div>' }, UFileUpload: true } },
		});
		await wrapper.get('input:not(:disabled)').setValue('Example');
		const uploads = wrapper.findAllComponents({ name: 'UFileUpload' });
		for (const field of uploads) field.vm.$emit('update:modelValue', new File(['image'], 'photo.png', { type: 'image/png' }));
		await wrapper.get('form').trigger('submit');
		await flushPromises();
		expect(upload).toHaveBeenCalledTimes(2);
		expect(save).toHaveBeenCalledWith('/merchant/events/sponsors', {
			method: 'POST',
			body: { name: 'Example', image_url: 'https://example.org/logo.webp', banner_url: 'https://example.org/banner.webp', website_url: null, details: '' },
		});
	});
});
