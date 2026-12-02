import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { defineComponent } from 'vue';
import ExportModal from '~/components/Form/Event/ExportModal.vue';

const Modal = defineComponent({ template: '<div><slot name="body" /><slot name="footer" /></div>' });
const Input = defineComponent({
	props: ['modelValue'], emits: ['update:modelValue'],
	template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)">',
});
const Select = defineComponent({
	props: ['modelValue', 'items'], emits: ['update:modelValue'],
	template: '<select :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)"><option v-for="item in items" :key="item.value" :value="item.value">{{ item.label }}</option></select>',
});
const mountModal = () => mountSuspended(ExportModal, { global: { stubs: { UModal: Modal, UInput: Input, USelect: Select } } });

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('event export modal', () => {
	it('defaults to all dates/statuses, downloads CSV and closes only on success', async () => {
		const fetch = vi.fn().mockResolvedValue('"Name","Status"\n"Gala","draft"');
		vi.stubGlobal('$fetch', fetch);
		const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:events');
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		const wrapper = await mountModal();
		expect(wrapper.findAll('input').map(input => (input.element as HTMLInputElement).value)).toEqual(['', '']);
		await wrapper.get('form').trigger('submit');
		await vi.waitFor(() => expect(wrapper.emitted('close')).toHaveLength(1));
		expect(fetch).toHaveBeenCalledWith('/merchant/events/export', {
			query: { start_date: undefined, end_date: undefined, status: undefined, sort: 'starts_desc' }, responseType: 'text',
		});
		expect(click).toHaveBeenCalledOnce();
		expect(createUrl).toHaveBeenCalledOnce();
		expect(createUrl.mock.calls[0]![0]).toBeInstanceOf(Blob);
		wrapper.unmount();
	});

	it('keeps an empty export open, then retries with independent dates/status/sort', async () => {
		const fetch = vi.fn().mockResolvedValue('');
		vi.stubGlobal('$fetch', fetch);
		const createUrl = vi.spyOn(URL, 'createObjectURL');
		const wrapper = await mountModal();
		await wrapper.get('form').trigger('submit');
		await vi.waitFor(() => expect(wrapper.text()).toContain('No events match these export filters.'));
		expect(wrapper.emitted('close')).toBeUndefined();
		expect(createUrl).not.toHaveBeenCalled();
		await wrapper.findAll('input')[0]!.setValue('2026-12-01');
		await wrapper.findAll('input')[1]!.setValue('2026-12-31');
		await wrapper.findAll('select')[0]!.setValue('published');
		await wrapper.findAll('select')[1]!.setValue('starts_asc');
		await wrapper.get('form').trigger('submit');
		expect(fetch).toHaveBeenLastCalledWith('/merchant/events/export', {
			query: { start_date: '2026-12-01', end_date: '2026-12-31', status: 'published', sort: 'starts_asc' }, responseType: 'text',
		});
		wrapper.unmount();
	});

	it('blocks reversed dates and preserves the modal on a failed request', async () => {
		const fetch = vi.fn().mockRejectedValue(new Error('unavailable'));
		vi.stubGlobal('$fetch', fetch);
		const wrapper = await mountModal();
		await wrapper.findAll('input')[0]!.setValue('2026-12-31');
		await wrapper.findAll('input')[1]!.setValue('2026-12-01');
		await wrapper.get('form').trigger('submit');
		expect(fetch).not.toHaveBeenCalled();
		await wrapper.findAll('input')[1]!.setValue('2026-12-31');
		await wrapper.get('form').trigger('submit');
		await vi.waitFor(() => expect(wrapper.text()).toContain('Could not export events. Please try again.'));
		expect(wrapper.emitted('close')).toBeUndefined();
		wrapper.unmount();
	});
});
