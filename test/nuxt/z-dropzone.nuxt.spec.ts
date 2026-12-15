import { describe, expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import ZDropzone from '~/components/Z/Dropzone/index.vue';

describe('ZDropzone', () => {
	it('shows upload affordance after deleting the only existing image', async () => {
		const wrapper = await mountSuspended(ZDropzone, {
			props: {
				multiple: false,
				existingImages: ['https://cdn.example.com/thumbnail.webp'],
			},
		});

		expect(wrapper.find('.preview-item').exists()).toBe(true);

		await wrapper.find('button.delete-button').trigger('click');
		await nextTick();

		expect(wrapper.find('.preview-item').exists()).toBe(false);
		expect(wrapper.text()).toContain('Drop a file here or click to upload');
		expect(wrapper.emitted('delete-image')).toBeTruthy();
	});

	it('shows upload affordance when existingImages is cleared by the parent', async () => {
		const wrapper = await mountSuspended(ZDropzone, {
			props: {
				multiple: false,
				existingImages: ['https://cdn.example.com/thumbnail.webp'],
			},
		});

		await wrapper.setProps({ existingImages: [] });
		await nextTick();

		expect(wrapper.find('.preview-item').exists()).toBe(false);
		expect(wrapper.text()).toContain('Drop a file here or click to upload');
	});

	it('keeps saved images visible beside newly selected files', async () => {
		vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:added');
		vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
		const wrapper = await mountSuspended(ZDropzone, {
			props: {
				multiple: true,
				existingImages: ['https://cdn.example.com/saved.webp'],
			},
		});

		await wrapper.getComponent({ name: 'UFileUpload' }).vm.$emit(
			'update:modelValue',
			[new File(['image'], 'added.png', { type: 'image/png' })],
		);
		await flushPromises();

		expect(wrapper.findAll('.preview-item')).toHaveLength(2);
		await wrapper.findAll('button.delete-button')[1]!.trigger('click');
		expect(wrapper.findAll('.preview-item')).toHaveLength(1);
		expect(wrapper.get('img').attributes('src')).toBe('blob:added');
	});
});
