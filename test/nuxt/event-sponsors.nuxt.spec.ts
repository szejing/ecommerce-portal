import { flushPromises } from '@vue/test-utils';
import { useNuxtApp } from '#imports';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { GROUP_CODE, MERCHANT, Package } from 'yeppi-common';
import { useMerchantInfoStore } from '~/stores/MerchantInfo/MerchantInfo';
import { MerchantInfo } from '~/utils/types/merchant-info';
import { useCanManageSponsors } from '~/composables/useCanManageSponsors';
import SponsorEditor from '~/components/Form/Event/SponsorEditor.vue';
import ZDropzone from '~/components/Z/Dropzone/index.vue';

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
			global: { stubs: { UFileUpload: true } },
		});
		expect(wrapper.findAllComponents(ZDropzone)).toHaveLength(2);
		expect(wrapper.findAllComponents(ZDropzone)[0]?.props('description')).toContain('1920 × 960');
		expect(wrapper.get<HTMLInputElement>('input:disabled').element.value).toBe('');
	});

	it('previews both images before uploading and submits their distinct URLs without an organizer', async () => {
		const upload = vi.spyOn(useNuxtApp().$api.image, 'upload')
			.mockResolvedValueOnce({ image: { url: 'https://example.org/logo.webp' } } as never)
			.mockResolvedValueOnce({ image: { url: 'https://example.org/banner.webp' } } as never);
		vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:sponsor-image').mockReturnValueOnce('blob:sponsor-banner');
		const revoke = vi.spyOn(URL, 'revokeObjectURL');
		const save = vi.fn().mockResolvedValue({ id: 's1' });
		vi.stubGlobal('$fetch', save);
		const wrapper = await mountSuspended(SponsorEditor, {
			global: { stubs: { UFileUpload: true } },
		});
		await wrapper.get('input:not(:disabled)').setValue('Example');
		const uploads = wrapper.findAllComponents({ name: 'UFileUpload' });
		for (const field of uploads) field.vm.$emit('update:modelValue', new File(['image'], 'photo.png', { type: 'image/png' }));
		await flushPromises();

		const review = wrapper.get('[aria-labelledby="sponsor-review-title"]');
		expect(review.text()).toContain('Example');
		expect(review.get('img[alt="Image"]').attributes('src')).toBe('blob:sponsor-image');
		expect(review.get('img[alt="Banner (optional)"]').attributes('src')).toBe('blob:sponsor-banner');
		expect(upload).not.toHaveBeenCalled();

		await wrapper.get('form').trigger('submit');
		await flushPromises();
		expect(upload).toHaveBeenCalledTimes(2);
		expect(revoke).toHaveBeenCalledWith('blob:sponsor-image');
		expect(revoke).toHaveBeenCalledWith('blob:sponsor-banner');
		expect(save).toHaveBeenCalledWith('/merchant/events/sponsors', {
			method: 'POST',
			body: { name: 'Example', image_url: 'https://example.org/logo.webp', banner_url: 'https://example.org/banner.webp', website_url: null, details: '' },
		});
	});

	it('reviews the saved sponsor and removes the banner preview when cleared', async () => {
		const wrapper = await mountSuspended(SponsorEditor, {
			props: {
				sponsor: {
					id: 's1', name: 'Example', image_url: 'https://example.org/logo.webp',
					banner_url: 'https://example.org/banner.webp', website_url: 'https://example.org', details: 'Sponsor details',
				},
			},
		});
		const review = wrapper.get('[aria-labelledby="sponsor-review-title"]');
		expect(review.text()).toContain('https://example.org');
		expect(review.text()).toContain('Sponsor details');
		expect(review.get('img[alt="Banner (optional)"]').attributes('src')).toBe('https://example.org/banner.webp');

		await wrapper.findAllComponents(ZDropzone)[1]!.get('button.delete-button').trigger('click');
		expect(review.find('img[alt="Banner (optional)"]').exists()).toBe(false);
		expect(review.get('img[alt="Image"]').attributes('src')).toBe('https://example.org/logo.webp');
	});
});
