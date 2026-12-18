import { expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { EventAddonQuantityMode, EventAddonRequirement } from 'yeppi-common';
import DetailsSection from '~/components/Z/Input/Event/DetailsSection.vue';
import ZDropzone from '~/components/Z/Dropzone/index.vue';
import DetailsLayout from '~/components/Form/Event/DetailsLayout.vue';
import ScheduleSection from '~/components/Z/Input/Event/ScheduleSection.vue';
import DatePicker from '~/components/Z/DatePicker.vue';
import { eventDetailsPayload, eventInputDate, initialEventDetailsForm } from '~/utils/event-form';

it('shows inline event errors and submits after correction', async () => {
	const state = reactive(initialEventDetailsForm());
	expect(state.sales_start).toBe(`${eventInputDate(new Date().toISOString(), state.timezone).slice(0, 10)}T00:00`);
	state.name = '   ';
	const wrapper = await mountSuspended(DetailsLayout, {
		props: {
			state,
			policies: [],
			thumbnailUrls: [],
			thumbnailDropzoneKey: 0,
			saveTicketType: async () => '',
			addonRequirement: EventAddonRequirement.OPTIONAL,
			addonQuantityMode: EventAddonQuantityMode.ANY_QTY,
		},
		global: {
			stubs: {
				ZInputProductLongDescriptionEditor: true,
				ZDropzone: true,
				ZInputEventTicketTypesSection: true,
				FormEventReviewSummary: true,
			},
		},
	});

	await wrapper.get('input[name="venue"]').setValue('a'.repeat(1001));
	await wrapper.get('input[name="latitude"]').setValue('-91');
	await wrapper.get('input[name="longitude"]').setValue('181');
	await wrapper.get('input[type="url"]').setValue('ftp://example.com');
	await wrapper.get('form').trigger('submit');
	await flushPromises();
	expect(wrapper.emitted('submit')).toBeUndefined();
	expect(wrapper.get('#event-section-details').text()).toContain('Enter an event name.');
	expect(wrapper.get('#event-section-schedule').text()).toContain('Select the event start and end dates.');

	const eventButton = wrapper.get('#event-section-schedule button[aria-required="true"]');
	expect(eventButton.attributes('aria-invalid')).toBe('true');
	expect(wrapper.text()).toContain('Use 1,000 characters or fewer for the venue.');
	expect(wrapper.text()).toContain('Enter a latitude between -90 and 90.');
	expect(wrapper.text()).toContain('Enter a longitude between -180 and 180.');
	expect(wrapper.get('#event-section-additional-settings').text()).toContain('Enter a valid HTTP or HTTPS URL');

	await wrapper.get('#event-section-details input[name="name"]').setValue('Festival');
	await wrapper.get('input[name="venue"]').setValue('   ');
	await wrapper.get('input[name="latitude"]').setValue('-90');
	await wrapper.get('input[name="longitude"]').setValue('180');
	await wrapper.get('input[type="url"]').setValue('https://example.com/live');
	state.starts_at = '2099-12-21T10:00';
	state.ends_at = state.starts_at;
	await flushPromises();
	expect(wrapper.text()).toContain('Choose an event end time after the start time.');
	expect(state.sales_end).toBe(state.ends_at);
	state.ends_at = '2099-12-21T11:00';
	await flushPromises();
	expect(eventButton.attributes('aria-invalid')).toBeUndefined();
	expect(state.sales_end).toBe(state.ends_at);
	state.sales_end = '2099-12-21T12:00';
	await flushPromises();
	expect(wrapper.text()).toContain('Sales must close after they open');
	state.ends_at = '2099-12-21T13:00';
	await flushPromises();
	expect(state.sales_end).toBe('2099-12-21T12:00');
	expect(wrapper.text()).not.toContain('Sales must close after they open');
	await wrapper.get('form').trigger('submit');
	await flushPromises();
	expect(wrapper.emitted('submit')).toBeUndefined();
	expect(wrapper.get('#event-section-details').text()).toContain('Enter a venue.');
	expect(wrapper.text()).not.toContain('Enter a latitude');
	expect(wrapper.text()).not.toContain('Enter a longitude');

	await wrapper.get('input[name="venue"]').setValue('Main hall');
	await wrapper.get('input[name="latitude"]').setValue('');
	await wrapper.get('input[name="longitude"]').setValue('');
	await wrapper.get('input[type="url"]').setValue('');
	await wrapper.get('form').trigger('submit');
	await flushPromises();
	expect(wrapper.emitted('submit')).toHaveLength(1);
	expect(wrapper.text()).not.toContain('Enter an event name.');
	expect(wrapper.text()).not.toContain('Select the event start and end dates.');
});

it('enables policy upload when an existing event loads and keeps cancelled events view-only', async ({ onTestFinished }) => {
	const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:policy');
	const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
	onTestFinished(() => {
		createUrl.mockRestore();
		revokeUrl.mockRestore();
	});
	const wrapper = await mountSuspended(DetailsLayout, {
		props: {
			state: reactive(initialEventDetailsForm()),
			policies: [],
			thumbnailUrls: [],
			thumbnailDropzoneKey: 0,
			saveTicketType: async () => '',
			addonRequirement: EventAddonRequirement.OPTIONAL,
			addonQuantityMode: EventAddonQuantityMode.ANY_QTY,
		},
		global: { stubs: { ZInputProductLongDescriptionEditor: true, ZDropzone: true, ZInputEventTicketTypesSection: true, FormEventReviewSummary: true } },
	});

	expect(wrapper.find('#event-section-policy').exists()).toBe(false);
	const uploadPolicy = vi.fn(async () => {});
	await wrapper.setProps({ uploadPolicy, policyUrl: null });
	const section = wrapper.get('#event-section-policy');
	const input = section.get('input[type="file"]');
	const file = new File(['policy'], 'policy.pdf', { type: 'application/pdf' });
	const files = [new File(['text'], 'policy.txt', { type: 'text/plain' })];
	Object.defineProperty(input.element, 'files', { get: () => files });
	await input.trigger('change');
	expect(section.get('[role="alert"]').text()).toContain('Choose a PDF');
	expect(section.text()).not.toContain('Preview PDF');
	files[0] = file;
	await input.trigger('change');
	expect(wrapper.emitted('update:policyFile')).toEqual([[file]]);
	await wrapper.setProps({ policyFile: file });
	expect(section.text()).toContain(file.name);
	const policyUrl = '/merchant/events/123/policy';
	await wrapper.setProps({ policyUrl });
	for (const [label, src] of [['View current policy', policyUrl], ['Preview PDF', 'blob:policy']] as const) {
		await section.findAll('button').find(button => button.text() === label)!.trigger('click');
		await flushPromises();
		const dialog = document.querySelector('[role="dialog"]')!;
		expect(dialog.querySelector('iframe')?.getAttribute('src')).toBe(src);
		dialog.querySelector('button')!.click();
		await flushPromises();
		expect(document.querySelector('[role="dialog"] iframe')).toBeNull();
	}
	expect(uploadPolicy).not.toHaveBeenCalled();
	await section.findAll('button').find(button => button.text() === 'Replace policy')!.trigger('click');
	expect(uploadPolicy).toHaveBeenCalledOnce();
	expect(wrapper.emitted('submit')).toBeUndefined();

	await wrapper.setProps({ policyFile: undefined });
	expect(revokeUrl).toHaveBeenCalledWith('blob:policy');
	await wrapper.setProps({ cancelled: true });
	expect(section.get('button').text()).toBe('View current policy');
	expect(section.find('input[type="file"]').exists()).toBe(false);
	wrapper.unmount();
});

it('keeps the early bird cutoff inclusive and ties the start to ticket sales', async () => {
	const state = reactive(initialEventDetailsForm());
	state.sales_start = '2026-12-14T00:00';
	state.sales_end = '2027-01-01T23:59';
	const wrapper = await mountSuspended(ScheduleSection, { props: { state } });
	const toggle = wrapper.get('[role="switch"]');
	expect(wrapper.text()).not.toContain('Early bird ends');
	await toggle.trigger('click');
	expect(state.early_bird_start).toBe(state.sales_start);
	await wrapper.findAll('button').find(button => button.text().includes('Select a date'))!.trigger('click');
	await flushPromises();
	const picker = wrapper.getComponent(DatePicker);
	expect(picker.props('minDate')).toEqual(new Date(2026, 11, 14));
	expect(picker.props('maxDate')).toEqual(new Date(2026, 11, 31));
	picker.vm.$emit('update:model-value', new Date(2026, 11, 21));
	await flushPromises();
	expect(state.early_bird_end).toBe('2026-12-21T23:59');
	const dates = wrapper.findAll('dd').map(row => row.text());
	expect(dates[0]).toMatch(/14.*21/);
	expect(dates[1]).toMatch(/22.*2027/);
	const payload = eventDetailsPayload(state, []);
	expect(payload.early_bird_start).toBe(payload.sales_start);
	expect(payload.early_bird_end).toBe('2026-12-21T15:59:59.999Z');
	state.sales_start = '2026-12-22T00:00';
	await flushPromises();
	expect(state.early_bird_start).toBe(state.sales_start);
	expect(wrapper.find('dl').exists()).toBe(false);
	await toggle.trigger('click');
	expect(eventDetailsPayload(state, [])).toMatchObject({ early_bird_start: null, early_bird_end: null });
});

it('opens only the storefront preview when requested by the footer', async () => {
	const wrapper = await mountSuspended(DetailsLayout, {
		props: {
			state: reactive(initialEventDetailsForm()),
			policies: [],
			thumbnailUrls: [],
			thumbnailDropzoneKey: 0,
			saveTicketType: async () => '',
			addonRequirement: EventAddonRequirement.OPTIONAL,
			addonQuantityMode: EventAddonQuantityMode.ANY_QTY,
		},
		global: { stubs: { ZInputProductLongDescriptionEditor: true, ZDropzone: true, ZInputEventTicketTypesSection: true } },
	});

	await wrapper.get('#event-section-details input[name="name"]').setValue('City Festival');
	expect(wrapper.text()).not.toContain('Storefront preview');
	await wrapper.setProps({ previewOpen: true });
	await flushPromises();
	const dialog = document.querySelector('[role="dialog"]');
	expect(dialog?.textContent).toContain('City Festival');
	expect(dialog?.querySelector('details')).toBeNull();
	expect(dialog?.querySelector('[aria-label="Expand preview"]')).toBeNull();
	expect(wrapper.emitted('submit')).toBeUndefined();
	wrapper.unmount();
});

it('keeps the replacement cover first when adding and deleting gallery images', async () => {
	const wrapper = await mountSuspended(DetailsSection, {
		props: {
			state: initialEventDetailsForm(),
			thumbnailUrls: ['/cover.jpg', '/saved.jpg'],
			thumbnailDropzoneKey: 0,
		},
		global: { stubs: { ZInputProductLongDescriptionEditor: true } },
	});
	const zones = wrapper.findAllComponents(ZDropzone);
	expect(zones).toHaveLength(2);
	const cover = zones[0]!;
	const gallery = zones[1]!;
	expect(cover.props('multiple')).toBe(false);
	expect(gallery.props('multiple')).toBe(true);
	const first = new File(['cover'], 'new.jpg');
	const second = new File(['gallery'], 'other.jpg');
	gallery.vm.$emit('files-selected', [second], ['blob:other']);
	cover.vm.$emit('files-selected', [first], ['blob:new']);
	expect(wrapper.emitted('files-selected')?.at(-1)).toEqual([
		[first, '/saved.jpg', second], ['blob:new', '/saved.jpg', 'blob:other'],
	]);
	gallery.vm.$emit('delete-image', '/saved.jpg');
	expect(wrapper.emitted('files-selected')?.at(-1)).toEqual([[first, second], ['blob:new', 'blob:other']]);
	cover.vm.$emit('files-selected', [], []);
	expect(wrapper.emitted('files-selected')?.at(-1)).toEqual([[second], ['blob:other']]);
});
