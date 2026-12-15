import { describe, expect, it } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import EventTickets from '~/components/Z/Section/Order/Detail/EventTickets.vue';
import type { TicketDeliveryResp } from '~/repository/modules/order/models/response/ticket-delivery.resp';

const delivery: TicketDeliveryResp = {
	status: 'ready',
	attempt_count: 0,
	email: 'buyer@example.org',
	can_download: true,
	can_resend: true,
	last_attempt_at: null,
	next_retry_at: null,
	failure_reason: null,
};

describe('Event Tickets on Order Details', () => {
	it('distinguishes historical orders and requests a PDF', async () => {
		const wrapper = await mountSuspended(EventTickets, { props: { delivery } });
		expect(wrapper.text()).toContain('No delivery record');
		await wrapper.findAll('button').find(button => button.text() === 'Download tickets')!.trigger('click');
		expect(wrapper.emitted('download')).toHaveLength(1);
	});

	it('shows scheduled retries and blocks manual sends', async () => {
		const wrapper = await mountSuspended(EventTickets, {
			props: { delivery: { ...delivery, status: 'failed', attempt_count: 3, next_retry_at: '2026-12-15T10:00:00Z', failure_reason: 'Could not prepare PDF' } },
		});
		expect(wrapper.text()).toContain('Next retry');
		expect(wrapper.text()).toContain('Attempts 3');
		expect(wrapper.text()).toContain('Could not prepare PDF');
		expect(wrapper.findAll('button').find(button => button.text() === 'Resend tickets')!.element.disabled).toBe(true);
	});

	it('confirms an alternate recipient for a single request', async () => {
		const wrapper = await mountSuspended(EventTickets, {
			props: { delivery },
			global: { stubs: { UModal: { props: ['open'], template: '<section v-if="open"><slot name="body" /></section>' } } },
		});
		await wrapper.findAll('button').find(button => button.text() === 'Resend tickets')!.trigger('click');
		const email = wrapper.get('input[type="email"]');
		await email.setValue('corrected@example.org');
		await wrapper.get('form').trigger('submit');
		expect(wrapper.emitted('resend')).toBeUndefined();
		await wrapper.get('[role="checkbox"]').trigger('click');
		await wrapper.get('form').trigger('submit');
		expect(wrapper.emitted('resend')).toEqual([[expect.stringMatching(/^[\da-f-]{36}$/), 'corrected@example.org']]);
	});
});
