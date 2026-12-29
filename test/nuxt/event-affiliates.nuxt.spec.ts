import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import { defineComponent, h, onUnmounted } from 'vue';
import { useRuntimeConfig } from '#imports';
import Affiliates from '~/components/Form/Event/Affiliates.vue';
import type { EventAffiliateReport } from '~/repository/modules/affiliate/response/event-affiliate.resp';

const assignment = { affiliate_id: 'a1', slug: 'runner & co', rate: 12.5, scope: 'tickets_only', is_active: true };
const report: EventAffiliateReport = {
	rows: [
		{ affiliate_id: 'a1', slug: assignment.slug, currency_code: 'MYR', transaction_count: 2, eligible_net_sales: 120.5, accrued_commission: 15.06 },
		{ affiliate_id: 'a2', slug: 'other-partner', currency_code: 'USD', transaction_count: 1, eligible_net_sales: 100, accrued_commission: 5 },
	],
	from: null,
	to: '2026-12-20T00:00:00.000Z',
	generated_at: '2026-12-20T00:00:01.000Z',
	needs_refund_review_count: 3,
};
const endpoint = '/merchant/events/event-id';

async function mountAffiliates({ canEdit = false, merchantId = 'M123', platform = 'wemotoo' } = {}) {
	const fetch = vi.fn(async (url: string, options: { method: string; body?: object; query?: object }) => {
		if (url.endsWith('/affiliate-report')) return report;
		if (url === '/merchant/affiliates') return { data: [{ id: 'a2', slug: 'other-partner' }] };
		if (options.method === 'PUT') return { ...assignment, ...(url.endsWith('/a2') ? { affiliate_id: 'a2', slug: 'other-partner' } : {}), ...options.body };
		return { affiliates: [assignment] };
	});
	vi.stubGlobal('$fetch', fetch);
	const TestTab = defineComponent({
		setup() {
			const config = useRuntimeConfig();
			const previousPlatform = config.public.appPlatform;
			config.public.appPlatform = platform;
			onUnmounted(() => {
				config.public.appPlatform = previousPlatform;
			});
			return () => h(Affiliates, { eventId: 'event-id', merchantId, canEdit, published: true });
		},
	});
	const wrapper = await mountSuspended(TestTab, { attachTo: document.body });
	await flushPromises();
	return { wrapper, fetch };
}

afterEach(() => vi.unstubAllGlobals());

it('copies the encoded public event link without giving view-only staff edit controls', async () => {
	const writeText = vi.fn().mockResolvedValue(undefined);
	vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { writeText } } }));
	const { wrapper, fetch } = await mountAffiliates();
	try {
		await wrapper.get('[data-testid="event-affiliate-copy"]').trigger('click');
		expect(writeText).toHaveBeenCalledWith('https://wemotoo.com/events/native/event-id?merchant_id=M123&ref=runner+%26+co');
		expect(wrapper.find('[data-testid="event-affiliate-add"]').exists()).toBe(false);
		expect(fetch).not.toHaveBeenCalledWith('/merchant/affiliates', expect.anything());
	} finally {
		wrapper.unmount();
	}
});

it.each([
	['when merchant id is missing', { merchantId: '' }],
	['on a platform without a public native event route', { platform: 'yeppi' }],
] as const)('does not offer a public link %s', async (_scenario, props) => {
	const { wrapper } = await mountAffiliates(props);
	try {
		expect(wrapper.find('[data-testid="event-affiliate-copy"]').exists()).toBe(false);
		expect(wrapper.text()).toContain('Public link unavailable');
	} finally {
		wrapper.unmount();
	}
});

it('offers the public URL as selectable text when clipboard access fails', async () => {
	const writeText = vi.fn().mockRejectedValue(new Error('Clipboard denied'));
	vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { writeText } } }));
	const { wrapper } = await mountAffiliates();
	try {
		await wrapper.get('[data-testid="event-affiliate-copy"]').trigger('click');
		await flushPromises();
		const input = wrapper.get<HTMLInputElement>('input[readonly]');
		expect(input.element.value).toBe('https://wemotoo.com/events/native/event-id?merchant_id=M123&ref=runner+%26+co');
	} finally {
		wrapper.unmount();
	}
});

it('updates the percentage and active state of the saved assignment', async () => {
	const { wrapper, fetch } = await mountAffiliates({ canEdit: true });
	try {
		await wrapper.get('[data-testid="event-affiliate-edit"]').trigger('click');
		await wrapper.get('[data-testid="event-affiliate-rate"]').setValue('7.25');
		await wrapper.get('[role="switch"]').trigger('click');
		await wrapper.get('[data-testid="event-affiliate-editor"]').trigger('submit');
		await flushPromises();
		expect(fetch).toHaveBeenCalledWith(`${endpoint}/affiliates/a1`, expect.objectContaining({
			method: 'PUT', body: { rate: 7.25, scope: 'tickets_only', is_active: false },
		}));
		expect(wrapper.find('[data-testid="event-affiliate-copy"]').exists()).toBe(false);
	} finally {
		wrapper.unmount();
	}
});

async function pick(wrapper: Awaited<ReturnType<typeof mountAffiliates>>['wrapper'], field: string, text: string) {
	await wrapper.get(`[data-testid="${field}"]`).trigger('keydown', { key: 'ArrowDown' });
	const option = await vi.waitFor(() => {
		const match = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(option => option.textContent?.trim() === text);
		expect(match).toBeDefined();
		return match!;
	});
	option.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
	await flushPromises();
}

it('authorizes an existing merchant affiliate for tickets and add-ons', async () => {
	const { wrapper, fetch } = await mountAffiliates({ canEdit: true });
	try {
		await wrapper.get('[data-testid="event-affiliate-add"]').trigger('click');
		await flushPromises();
		await pick(wrapper, 'event-affiliate-select', 'other-partner');
		await pick(wrapper, 'event-affiliate-scope', 'Tickets + event merchandise add-ons');
		await wrapper.get('[data-testid="event-affiliate-rate"]').setValue('7.25');
		await wrapper.get('[data-testid="event-affiliate-editor"]').trigger('submit');
		await flushPromises();
		expect(fetch).toHaveBeenCalledWith(`${endpoint}/affiliates/a2`, expect.objectContaining({
			method: 'PUT', body: { rate: 7.25, scope: 'tickets_and_addons', is_active: true },
		}));
		expect(wrapper.findAll('[data-testid="event-affiliate-copy"]')).toHaveLength(2);
	} finally {
		wrapper.unmount();
	}
});

it('queries the event report using UTC bounds and shows pending totals and refund review', async () => {
	const { wrapper, fetch } = await mountAffiliates();
	try {
		const results = wrapper.get('[data-testid="event-affiliate-report"]');
		expect(results.text()).toContain('Distinct transactions');
		expect(results.text()).toContain('120.50');
		expect(results.text()).toContain('15.06');
		expect(results.text()).toContain('MYR');
		expect(results.text()).toContain('Pending payout');
		expect(results.text()).toContain('Refunds needing review (event-wide): 3');
		expect(results.text()).toContain('Report cutoff (UTC)');
		expect(results.text()).toContain('Generated (UTC)');
		await pick(wrapper, 'event-affiliate-report-affiliate', 'other-partner');
		expect(results.text()).not.toContain('120.50');
		expect(results.text()).toContain('USD');
		await wrapper.get('[data-testid="event-affiliate-report-from"]').setValue('2026-12-01T08:30');
		await wrapper.get('[data-testid="event-affiliate-report-filters"]').trigger('submit');
		await flushPromises();
		expect(fetch).toHaveBeenCalledWith(`${endpoint}/affiliate-report`, expect.objectContaining({
			method: 'GET', query: { from: '2026-12-01T08:30:00.000Z', to: undefined },
		}));
	} finally {
		wrapper.unmount();
	}
});

it('keeps the historical affiliate filter when a narrower range has no matching rows', async () => {
	const { wrapper, fetch } = await mountAffiliates();
	try {
		const results = wrapper.get('[data-testid="event-affiliate-report"]');
		const select = results.get('[data-testid="event-affiliate-report-affiliate"]');
		await pick(wrapper, 'event-affiliate-report-affiliate', 'other-partner');
		expect(select.text()).toBe('other-partner');
		expect(results.get('table').text()).toContain('USD');

		const from = '2026-12-19T00:00';
		const narrowed = { ...report, from: `${from}:00.000Z`, rows: [report.rows[0]!], needs_refund_review_count: 2 };
		const response = Promise.withResolvers<EventAffiliateReport>();
		fetch.mockReturnValueOnce(response.promise);
		await wrapper.get('[data-testid="event-affiliate-report-from"]').setValue(from);
		await wrapper.get('[data-testid="event-affiliate-report-filters"]').trigger('submit');
		const labelWhileLoading = select.text();
		response.resolve(narrowed);
		await flushPromises();

		expect(results.find('table').exists()).toBe(false);
		expect(results.text()).not.toContain('120.50');
		expect(results.text()).toContain('No pending commissions match this report.');
		expect(select.text()).toBe('other-partner');
		expect(labelWhileLoading).toBe('other-partner');
		expect(results.text()).toContain('Refunds needing review (event-wide): 2');
	} finally {
		wrapper.unmount();
	}
});
