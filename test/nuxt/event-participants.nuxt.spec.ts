import { useAuthStore } from '~/stores/Auth/Auth';
import { useAppUiStore } from '~/stores/AppUi/AppUi';
import { useCanManageSponsors, useEventPlan } from '~/composables/useCanManageSponsors';
import { Package } from 'yeppi-common';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import Participants from '~/components/Form/Event/Participants.vue';

it('keeps a checked-out participant attended and opens their read-only admission log', async () => {
	const ticket = {
		id: 'abc', participant_name: 'Amira', ticket_type_name: 'VIP', order_no: 'ORD1',
		record_type: 'order', payment_status: 'paid', status: 'checked_out',
		first_check_in_at: '2026-12-01T12:00:00Z', created_at: '2026-12-01T10:00:00Z',
	};
	const fetch = vi.fn().mockResolvedValue({ history: [], total: 0 });
	vi.stubGlobal('$fetch', fetch);
	try {
		const wrapper = await mountSuspended(Participants, { props: {
			eventId: 'event1', ticketTypes: [], result: { tickets: [ticket], total: 1, registered: 4, attended: 3 },
			selected: [], page: 1, filters: { search: '', payment: 'all', attendance: 'all', ticket_type_id: 'all', sort: 'newest' },
			busy: false, failed: false, full: false,
		} });
		expect(wrapper.text()).toContain('75%');
		const row = wrapper.get('tbody tr');
		expect(row.text()).toContain('VIP');
		expect(row.text()).toContain('Attended');
		await row.trigger('click');
		await flushPromises();
		expect(fetch).toHaveBeenCalledWith('/merchant/events/event1/tickets/abc/admissions', expect.anything());
		expect(fetch.mock.calls.some(([url]) => url.endsWith('/documents'))).toBe(false);
		wrapper.unmount();
	} finally {
		vi.unstubAllGlobals();
	}
});

it('reads event access from staff session exclusions before any profile is loaded', () => {
	const auth = useAuthStore();
	const ui = useAppUiStore();
	try {
		auth.$patch({ user: { staff_role_ids: ['staff'], staff_role_permissions: ['events.view'] } });
		const sponsors = useCanManageSponsors();
		const plan = useEventPlan();
		ui.setExcludeRoutes(['nav.products']);
		expect(sponsors.value).toBe(true);
		expect(plan.value).toBe(Package.EVENTS);
		ui.setExcludeRoutes([]);
		expect(plan.value).toBe(Package.FULL);
		ui.setExcludeRoutes(['nav.events', '/events']);
		expect(sponsors.value).toBe(false);
	} finally {
		auth.$reset();
		ui.$reset();
	}
});
