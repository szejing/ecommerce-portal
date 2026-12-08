<template>
	<ZPagePanel id="analytics-visitors" :title="t('visitorAnalytics.title')" back-to="/analytics">
		<div class="flex min-w-0 flex-col gap-5 lg:gap-10" :aria-busy="loading">
			<div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
				<div class="min-w-0 space-y-1.5">
					<h2 class="sr-only font-semibold tracking-tight text-highlighted lg:not-sr-only lg:text-3xl">{{ t('visitorAnalytics.title') }}</h2>
					<p class="max-w-2xl text-sm leading-relaxed text-muted sm:text-base">{{ t('visitorAnalytics.description') }}</p>
				</div>
				<div class="w-full max-w-md shrink-0 lg:w-auto lg:max-w-none">
					<p class="mb-2 text-xs font-medium uppercase tracking-wide text-muted">{{ t('pages.orderAnalyticsDateRange') }}</p>
					<ZDateRange
						:model-value="range"
						:min-date="earliestDate"
						:max-date="latestDate"
						:reference-date="latestDate"
						:disabled="loading"
						@update:model-value="applyRange"
					/>
				</div>
			</div>

			<ZListingError v-if="failed" @retry="retryReport" />
			<template v-else-if="loading">
				<span class="sr-only" role="status">{{ t('visitorAnalytics.loading') }}</span>
				<div class="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 lg:gap-4 xl:grid-cols-3">
					<USkeleton v-for="metric in metrics" :key="metric.key" class="h-20" />
				</div>
				<USkeleton class="h-48 lg:h-80" />
			</template>
			<template v-else-if="report">
				<section aria-labelledby="visitor-analytics-overview" class="space-y-2 lg:space-y-4">
					<h3 id="visitor-analytics-overview" class="text-sm font-semibold text-highlighted">{{ t('pages.orderAnalyticsSectionOverview') }}</h3>
					<ZDashboardStats compact-on-mobile :stats="visitorStats" class="xl:grid-cols-3!" />
					<p v-if="hasHistory" class="text-xs text-muted">{{ t('visitorAnalytics.overlap') }}</p>
				</section>

				<section aria-labelledby="visitor-analytics-trend" class="space-y-2 lg:space-y-4">
					<h3 id="visitor-analytics-trend" class="text-sm font-semibold text-highlighted">{{ t('visitorAnalytics.daily') }}</h3>
					<UCard :ui="{ root: 'min-w-0 overflow-visible', header: 'max-lg:p-3', body: '!px-0 !pt-0 !pb-3' }">
						<template #header>
							<div class="flex flex-wrap items-center justify-between gap-3">
								<ul class="flex flex-wrap gap-x-4 gap-y-2 text-sm text-toned" :aria-label="t('visitorAnalytics.legend')">
									<li v-for="metric in metrics" :key="metric.key" class="flex items-center gap-2">
										<span aria-hidden="true" class="size-2.5 rounded-full" :style="{ backgroundColor: metric.color }" />
										{{ metric.label }}
									</li>
								</ul>
								<UButton type="button" icon="i-lucide-download" color="neutral" variant="outline" :label="t('visitorAnalytics.exportDaily')" :disabled="!hasHistory" class="max-lg:min-h-11" @click="exportDaily" />
							</div>
							<p v-if="chartStatus" class="mt-2 text-sm text-toned" role="status">{{ chartStatus }}</p>
							<p v-if="!hasHistory" class="mt-1 text-xs text-muted">{{ t('visitorAnalytics.noHistoryHint') }}</p>
						</template>
						<UChart
							type="line"
							index="date"
							:data="chartData"
							:categories="chartCategories"
							:aria-label="t('visitorAnalytics.daily')"
							:aria-description="chartStatus || undefined"
							:format="formatChartCount"
							:height="isWide ? 320 : 192"
							:initial-width="320"
							:legend="false"
							:points="hasHistory && chartData.length <= 7"
							:tooltip="hasHistory"
							:transition="false"
							:x-axis="!hasHistory || (isWide && chartData.length <= 31)"
							:y-axis="hasHistory"
						/>
						<details v-if="hasHistory" class="border-t border-default px-3 sm:px-6">
							<summary class="min-h-11 cursor-pointer py-3 text-sm font-medium text-primary">{{ t('visitorAnalytics.showDaily') }}</summary>
							<table class="w-full table-fixed text-sm">
								<caption class="sr-only">{{ t('visitorAnalytics.daily') }}</caption>
								<thead class="text-toned">
									<tr class="border-b border-default">
										<th scope="col" class="w-[27%] py-2 text-left">{{ t('visitorAnalytics.date') }}</th>
										<th v-for="metric in metrics" :key="metric.key" scope="col" class="wrap-break-word px-1 py-2 text-right">{{ metric.shortLabel }}</th>
										<th scope="col" class="wrap-break-word py-2 text-right">{{ t('visitorAnalytics.visits') }}</th>
									</tr>
								</thead>
								<tbody>
									<tr v-for="day in report.daily" :key="day.date" class="border-b border-default last:border-0">
										<th scope="row" class="py-2 text-left font-normal">{{ formatDate(day.date) }}</th>
										<td v-for="metric in metrics" :key="metric.key" class="wrap-anywhere px-1 py-2 text-right tabular-nums">{{ formatNumber(day[metric.key]) }}</td>
										<td class="wrap-anywhere py-2 text-right tabular-nums">{{ formatNumber(day.visits) }}</td>
									</tr>
								</tbody>
							</table>
						</details>
						<p v-if="report.tracking_started_on" class="mt-2 px-3 text-xs text-muted sm:px-6">
							{{ t('visitorAnalytics.trackingSince', { date: formatDate(report.tracking_started_on) }) }} · {{ report.timezone }}
						</p>
					</UCard>
				</section>

				<section aria-labelledby="visitor-analytics-sources" class="space-y-2 lg:space-y-4">
					<h3 id="visitor-analytics-sources" class="text-sm font-semibold text-highlighted">{{ t('visitorAnalytics.sources') }}</h3>
					<UCard :ui="{ body: 'max-lg:p-3' }">
						<table v-if="report.sources.length" class="w-full text-sm">
							<caption class="sr-only">{{ t('visitorAnalytics.sources') }}</caption>
							<thead class="text-muted">
								<tr class="border-b border-default">
									<th scope="col" class="pb-2 text-left">{{ t('visitorAnalytics.channel') }}</th>
									<th scope="col" class="pb-2 text-right">{{ t('visitorAnalytics.visits') }}</th>
								</tr>
							</thead>
							<tbody>
								<tr v-for="row in report.sources" :key="row.source" class="border-b border-default last:border-0">
									<th scope="row" class="py-2 text-left font-normal">{{ t(`visitorAnalytics.channels.${row.source}`) }}</th>
									<td class="py-2 text-right tabular-nums">{{ formatNumber(row.visits) }}</td>
								</tr>
							</tbody>
						</table>
						<p v-else class="text-sm text-muted">{{ t('visitorAnalytics.noVisits') }}</p>
					</UCard>
				</section>
			</template>
		</div>
	</ZPagePanel>
</template>

<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core';
import { format, parseISO } from 'date-fns';
import type { Range } from '~/utils/interface';
import { visitorDailyCsv, type VisitorCounts, type VisitorDateRange, type VisitorReport } from '~/utils/visitor-analytics';

const { t, locale } = useI18n();
const { $api } = useNuxtApp();

useHead({ title: () => t('visitorAnalytics.title') });

const isWide = useMediaQuery('(min-width: 640px)');
const range = shallowRef<Range>({ start: undefined, end: undefined });
const report = shallowRef<VisitorReport>();
const requestedRange = shallowRef<VisitorDateRange>();
const loading = ref(true);
const failed = ref(false);
const earliestDate = computed(() => report.value ? parseISO(report.value.retention_start_date) : undefined);
const latestDate = computed(() => report.value ? parseISO(report.value.latest_available_date) : undefined);
const hasHistory = computed(() => Boolean(report.value?.daily.length));
const metrics = computed(() => [
	{ key: 'visitors', label: t('visitorAnalytics.visitors'), shortLabel: t('visitorAnalytics.visitors'), color: 'var(--ui-chart-1)', icon: 'i-heroicons-users', iconBg: 'bg-primary/10', iconColor: 'text-primary' },
	{ key: 'new_visitors', label: t('visitorAnalytics.newVisitors'), shortLabel: t('visitorAnalytics.new'), color: 'var(--ui-chart-2)', icon: 'i-heroicons-user-plus', iconBg: 'bg-info/10', iconColor: 'text-info' },
	{ key: 'returning_visitors', label: t('visitorAnalytics.returningVisitors'), shortLabel: t('visitorAnalytics.returning'), color: 'var(--ui-chart-3)', icon: 'i-heroicons-arrow-path', iconBg: 'bg-secondary/10', iconColor: 'text-secondary' },
] as const);
const chartCategories = computed(() => [...metrics.value]);
const chartData = computed<({ date: string } & Partial<VisitorCounts>)[]>(() => {
	const current = report.value;
	if (!current) return [];
	if (current.daily.length) return current.daily;
	// Show the selected dates without plotting counts for dates without tracking.
	return [...new Set([current.start_date, current.end_date])].map((date) => ({ date }));
});
const chartStatus = computed(() => {
	if (!hasHistory.value) return t('visitorAnalytics.noHistory');
	return report.value?.totals.visitors ? '' : t('visitorAnalytics.noTraffic');
});
const numberFormat = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }));
const dateFormat = computed(() => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }));
const formatNumber = (value: number) => numberFormat.value.format(value);
const formatChartCount = (value: number) => Number.isInteger(value) && value >= 0 ? formatNumber(value) : '';
const formatDate = (value: string) => dateFormat.value.format(new Date(`${value}T00:00:00Z`));
const visitorStats = computed(() => metrics.value.map(({ key, label, icon, iconBg, iconColor }) => ({
	title: label,
	value: report.value && hasHistory.value ? formatNumber(report.value.totals[key]) : '—',
	icon,
	iconBg,
	iconColor,
})));

onMounted(() => loadReport());

async function loadReport(query?: VisitorDateRange) {
	requestedRange.value = query;
	loading.value = true;
	failed.value = false;
	try {
		const next = await $api.visitorAnalytics.getReport(query);
		report.value = next;
		range.value = { start: parseISO(next.start_date), end: parseISO(next.end_date) };
	} catch {
		failed.value = true;
	} finally {
		loading.value = false;
	}
}

function applyRange(selection: Range) {
	if (loading.value || !selection.start || !selection.end) return;
	const start_date = format(selection.start, 'yyyy-MM-dd');
	const end_date = format(selection.end, 'yyyy-MM-dd');
	if (!failed.value && start_date === report.value?.start_date && end_date === report.value?.end_date) return;
	range.value = selection;
	return loadReport({ start_date, end_date });
}

function retryReport() {
	return loadReport(requestedRange.value);
}

function exportDaily() {
	const current = report.value;
	if (!current?.daily.length || loading.value || failed.value) return;
	const url = URL.createObjectURL(new Blob([visitorDailyCsv(current.daily)], { type: 'text/csv;charset=utf-8' }));
	const link = document.createElement('a');
	link.href = url;
	link.download = `daily-visitors-${current.start_date}-${current.end_date}.csv`;
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
</script>
