import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, onUnmounted } from 'vue';
import { TooltipProvider } from 'reka-ui';
import { useRuntimeConfig } from '#imports';
import VisitorsPage from '~/pages/analytics/visitors.vue';
import VisitorAnalyticsModule from '~/repository/modules/visitor-analytics';
import type { VisitorReport } from '~/utils/visitor-analytics';

const report: VisitorReport = {
	start_date: '2026-11-29',
	end_date: '2026-11-30',
	timezone: 'Asia/Kuala_Lumpur',
	tracking_started_on: '2026-11-29',
	earliest_available_date: '2026-11-29',
	latest_available_date: '2026-11-30',
	retention_start_date: '2025-10-30',
	totals: { visitors: 2, new_visitors: 2, returning_visitors: 1, visits: 3 },
	daily: [
		{ date: '2026-11-29', visitors: 2, new_visitors: 2, returning_visitors: 0, visits: 2 },
		{ date: '2026-11-30', visitors: 1, new_visitors: 0, returning_visitors: 1, visits: 1 },
	],
	sources: [{ source: 'direct', visits: 3 }],
};

afterEach(() => {
	vi.restoreAllMocks();
});

it.each([
	{ daily: [], tracking_started_on: null, message: 'No tracking data for these dates' },
	{ daily: [{ date: '2026-11-30', visitors: 0, new_visitors: 0, returning_visitors: 0, visits: 0 }], tracking_started_on: '2026-11-29', message: 'No visitors recorded in this date range.' },
])('keeps the chart visible with $message', async ({ message, ...rows }) => {
	vi.spyOn(VisitorAnalyticsModule.prototype, 'getReport').mockResolvedValue({
		...report,
		...rows,
		totals: { visitors: 0, new_visitors: 0, returning_visitors: 0, visits: 0 },
		sources: [],
	});
	const wrapper = await mountSuspended(defineComponent({
		setup: () => () => h(TooltipProvider, null, { default: () => h(VisitorsPage) }),
	}), {
		global: { stubs: { ZPagePanel: { template: '<main><slot /></main>' } } },
	});
	try {
		await flushPromises();
		expect(wrapper.text()).toContain(message);
		expect(wrapper.find('svg[aria-label="Daily visitors"]').exists()).toBe(true);
		const exportButton = wrapper.findAll('button').find((button) => button.text() === 'Export daily CSV');
		expect(exportButton?.attributes('disabled') !== undefined).toBe(rows.daily.length === 0);
	} finally {
		wrapper.unmount();
	}
});

describe.each(['wemotoo', 'yeppi'] as const)('%s Visitors report on mobile', (platform) => {
	it('plots the applied range and exports the same daily rows', async () => {
		const source = platform === 'yeppi' ? 'yeppi' : 'direct';
		const getReport = vi.spyOn(VisitorAnalyticsModule.prototype, 'getReport')
			.mockResolvedValueOnce({ ...report, sources: [{ source, visits: 3 }] })
			.mockResolvedValueOnce({
				...report,
				start_date: '2026-11-30',
				totals: { visitors: 1, new_visitors: 0, returning_visitors: 1, visits: 1 },
				daily: report.daily.slice(1),
				sources: [{ source: 'direct', visits: 1 }],
			});
		const blob = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:visitor-report');
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		const TestPage = defineComponent({
			setup() {
				const config = useRuntimeConfig();
				const previousPlatform = config.public.appPlatform;
				config.public.appPlatform = platform;
				onUnmounted(() => {
					config.public.appPlatform = previousPlatform;
				});
				return () => h(TooltipProvider, null, { default: () => h(VisitorsPage) });
			},
		});
		const wrapper = await mountSuspended(TestPage, {
			global: { stubs: { ZPagePanel: { template: '<main><slot /></main>' } } },
		});

		try {
			await flushPromises();
			expect(wrapper.find('svg[aria-label="Daily visitors"]').exists()).toBe(true);
			expect(wrapper.get('details tbody').findAll('tr')).toHaveLength(2);
			expect(wrapper.text()).toContain(platform === 'yeppi' ? 'Yeppi' : 'Direct');

			const getExport = () => wrapper.findAll('button').find((button) => button.text() === 'Export daily CSV')!;
			const buttons = wrapper.findAll('button');
			expect(buttons.some((button) => button.text() === 'Tomorrow')).toBe(false);
			const today = buttons.find((button) => button.text() === 'Today')!;
			expect(getReport).toHaveBeenCalledTimes(1);
			await today.trigger('click');
			await flushPromises();
			expect(getReport).toHaveBeenLastCalledWith({ start_date: '2026-11-30', end_date: '2026-11-30' });
			expect(wrapper.get('details tbody').findAll('tr')).toHaveLength(1);
			await getExport().trigger('click');
			const csv = blob.mock.calls[0]?.[0];
			expect(csv).toBeDefined();
			expect(await (csv as Blob).text()).toBe('date,visitors,new_visitors,returning_visitors,visits\r\n2026-11-30,1,0,1,1\r\n');
		} finally {
			wrapper.unmount();
		}
	});
});
