<template>
	<UCard data-testid="event-affiliate-report">
		<template #header>
			<div class="flex flex-wrap items-center gap-2">
				<h2 class="font-semibold">{{ label('report') }}</h2>
				<UBadge color="warning" variant="subtle">{{ label('pending') }}</UBadge>
			</div>
		</template>
		<form data-testid="event-affiliate-report-filters" class="flex flex-wrap items-end gap-3" @submit.prevent="loadReport">
			<UFormField :label="label('from')">
				<UInput v-model="from" data-testid="event-affiliate-report-from" type="datetime-local" :disabled="loading" />
			</UFormField>
			<UFormField :label="label('to')">
				<UInput v-model="to" type="datetime-local" :disabled="loading" />
			</UFormField>
			<UFormField :label="label('affiliate')">
				<USelect
					:model-value="affiliate?.value ?? 'all'"
					data-testid="event-affiliate-report-affiliate"
					:items="affiliateOptions"
					@update:model-value="affiliate = $event === 'all' ? undefined : affiliateOptions.find(option => option.value === $event)"
				/>
			</UFormField>
			<UButton type="submit" color="neutral" variant="outline" icon="i-lucide-refresh-cw" :loading="loading">{{ label('runReport') }}</UButton>
		</form>
		<UAlert v-if="error" class="mt-4" color="error" role="alert" :title="error" />
		<template v-if="report">
			<ul class="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted" aria-live="polite">
				<li v-if="report.from">{{ label('from') }}: <time :datetime="report.from">{{ utcDisplay(report.from) }}</time></li>
				<li v-if="report.to">{{ label('cutoff') }}: <time :datetime="report.to">{{ utcDisplay(report.to) }}</time></li>
				<li>{{ label('generated') }}: <time :datetime="report.generated_at">{{ utcDisplay(report.generated_at) }}</time></li>
			</ul>
			<p class="mt-2 text-sm" aria-live="polite">{{ t('eventManagement.affiliates.refundReview', { count: n(report.needs_refund_review_count) }) }}</p>
			<p v-if="!rows.length" class="mt-4 text-sm text-muted">{{ label('noAccruals') }}</p>
			<UTable v-else class="mt-3" :data="rows" :columns="columns" :aria-label="label('report')" />
		</template>
	</UCard>
</template>

<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui';
import type { EventAffiliateAssignment, EventAffiliateReport, EventAffiliateReportRow } from '~/repository/modules/affiliate/response/event-affiliate.resp';

const props = defineProps<{ eventId: string; assignments: EventAffiliateAssignment[] }>();
const { $api } = useNuxtApp();
const { t, n, d } = useI18n();
const label = (key: string) => t(`eventManagement.affiliates.${key}`);
const from = ref('');
const to = ref('');
const affiliate = shallowRef<{ value: string; label: string }>();
const loading = ref(false);
const error = ref('');
const report = shallowRef<EventAffiliateReport>();
const affiliateOptions = computed(() => {
	// Include historical affiliates even if they are no longer authorized for this event.
	const options = new Map((report.value?.rows ?? []).map(row => [row.affiliate_id, row.slug]));
	for (const row of props.assignments) options.set(row.affiliate_id, row.slug);
	const selected = affiliate.value;
	if (selected && !options.has(selected.value)) options.set(selected.value, selected.label);
	return [{ label: label('allAffiliates'), value: 'all' }, ...Array.from(options, ([value, label]) => ({ value, label }))];
});
const rows = computed(() => (report.value?.rows ?? []).filter(row => !affiliate.value || row.affiliate_id === affiliate.value.value));
const columns = computed<TableColumn<EventAffiliateReportRow>[]>(() => [
	{ accessorKey: 'slug', header: label('affiliate') },
	{ accessorKey: 'currency_code', header: label('currency') },
	{ accessorKey: 'transaction_count', header: label('transactions'), cell: ({ row }) => n(row.original.transaction_count) },
	{ accessorKey: 'eligible_net_sales', header: label('netSales'), cell: ({ row }) => formatAmount(row.original.eligible_net_sales, row.original.currency_code) },
	{ accessorKey: 'accrued_commission', header: label('accrual'), cell: ({ row }) => formatAmount(row.original.accrued_commission, row.original.currency_code) },
]);

function formatAmount(value: number, currency: string) {
	return n(Number(value), { style: 'currency', currency, currencyDisplay: 'code' });
}

function utcDisplay(value: string) {
	return d(new Date(value), { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC' });
}

async function loadReport() {
	if (loading.value) return;
	const lower = from.value ? new Date(`${from.value}Z`) : undefined;
	const upper = to.value ? new Date(`${to.value}Z`) : undefined;
	if ((lower && !Number.isFinite(+lower)) || (upper && !Number.isFinite(+upper)) || (lower && upper && lower > upper)) {
		error.value = label('invalidRange');
		return;
	}
	loading.value = true;
	error.value = '';
	report.value = undefined;
	try {
		report.value = await $api.affiliate.getEventReport(props.eventId, { from: lower?.toISOString(), to: upper?.toISOString() });
	} catch {
		error.value = label('reportFailed');
	} finally {
		loading.value = false;
	}
}

onMounted(loadReport);
</script>
