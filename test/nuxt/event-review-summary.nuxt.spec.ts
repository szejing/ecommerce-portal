import { expect, it } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import ReviewSummary from '~/components/Form/Event/ReviewSummary.vue';
import { blankEventTicketType, initialEventDetailsForm } from '~/utils/event-form';

it('distinguishes sold-out capacity from unlimited entry and keeps free early-bird prices visible', async () => {
	const wrapper = await mountSuspended(ReviewSummary, {
		props: {
			state: initialEventDetailsForm(),
			policies: [],
			imageUrls: [],
			ticketTypes: [{ ...blankEventTicketType(), name: 'VIP', price: 25, early_bird_price: 0, capacity: 0, entry_limit: 0, is_active: false }],
		},
	});

	const ticket = wrapper.get('article');
	expect(ticket.text()).toContain('VIP');
	expect(ticket.text()).toContain('Inactive');
	expect(ticket.findAll('dd').map((value) => value.text())).toEqual([expect.stringContaining('25'), expect.stringContaining('0'), '0', 'Unlimited']);
});

it('shows each schedule window as one local date range', async () => {
	const state = {
		...initialEventDetailsForm(),
		starts_at: '2026-12-20T09:00', ends_at: '2026-12-21T18:00',
		sales_start: '2026-12-01T08:00', sales_end: '2026-12-19T20:00',
		early_bird_start: '2026-12-01T08:00', early_bird_end: '2026-12-05T12:00',
	};
	const wrapper = await mountSuspended(ReviewSummary, { props: { state, policies: [], imageUrls: [] } });
	const rows = wrapper.findAll('dl > div').map((row) => [row.get('dt').text(), row.get('dd').text().replaceAll('\u00a0', ' ')]);
	expect(rows).toEqual(expect.arrayContaining([
		['Event date', '2026-12-20 – 2026-12-21'],
		['Sales date', '2026-12-01 – 2026-12-19'],
		['Early bird date', '2026-12-01 – 2026-12-05'],
	]));
});
