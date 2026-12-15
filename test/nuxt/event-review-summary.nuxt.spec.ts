import { expect, it } from 'vitest';
import { nextTick } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import ReviewSummary from '~/components/Form/Event/ReviewSummary.vue';
import StorefrontPreview from '~/components/Form/Event/StorefrontPreview.vue';
import { blankEventTicketType, initialEventDetailsForm } from '~/utils/event-form';

it('shows the event-local date range without internal sales settings', async () => {
	const state = {
		...initialEventDetailsForm(),
		starts_at: '2026-12-20T09:00', ends_at: '2026-12-21T18:00',
		sales_start: '2026-12-01T08:00', sales_end: '2026-12-19T20:00',
	};
	const wrapper = await mountSuspended(StorefrontPreview, { props: { state, ticketTypes: [] } });
	expect(wrapper.text()).toContain('2026-12-20 – 2026-12-21');
	expect(wrapper.text()).toContain('09:00 – 18:00');
	expect(wrapper.text()).not.toContain('2026-12-01');
});

it('previews the first cover, local times, active tickets and safe rich text', async () => {
	const state = {
		...initialEventDetailsForm(),
		name: 'Night run',
		venue: 'City park',
		starts_at: '2026-12-20T19:00',
		ends_at: '2026-12-20T22:30',
		description: '<p><strong>Bring water</strong></p><img src="https://example.com/map.jpg" onerror="alert(1)">',
	};
	const wrapper = await mountSuspended(ReviewSummary, {
		props: {
			state, open: true, imageUrls: ['/cover.jpg', '/extra.jpg'],
			ticketTypes: [
				{ ...blankEventTicketType(), name: 'Runner', price: 25 },
				{ ...blankEventTicketType(), name: 'Staff', is_active: false },
			],
		},
	});
	const preview = wrapper.getComponent(StorefrontPreview);
	expect(preview.get('img').attributes('src')).toBe('/cover.jpg');
	document.querySelector<HTMLButtonElement>('[role="dialog"] button[aria-label="Next image"]')!.click();
	await nextTick();
	expect(preview.get('img').attributes('src')).toBe('/extra.jpg');
	expect(preview.text()).toContain('19:00 – 22:30');
	expect(preview.text()).toContain('City park');
	expect(preview.text()).toContain('Runner');
	expect(preview.text()).not.toContain('Staff');
	expect(preview.text()).toMatch(/From .*25/);
	expect(preview.get('strong').text()).toBe('Bring water');
	expect(preview.get('img[src="https://example.com/map.jpg"]').attributes('onerror')).toBeUndefined();
	wrapper.unmount();
});
