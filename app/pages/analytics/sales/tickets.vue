<template>
	<ZPagePanel id="analytics-sales-tickets" :title="t('ticketSales.title')" back-to="/analytics/sales">
		<UAlert v-if="!allowed" color="error" :title="t('error.permissionRestricted')" />
		<div v-else class="min-w-0 space-y-5">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<ZDateRange v-model="range" />
				<UButton icon="i-lucide-download" :disabled="loading || !!error || !filtered.length" :label="t('common.export') + ' CSV'" @click="exportCsv" />
			</div>
			<div class="flex flex-wrap gap-3">
				<UInput v-model="search" class="min-w-48 flex-1" icon="i-lucide-search" :placeholder="t('ticketSales.search')" :aria-label="t('ticketSales.search')" />
				<USelect v-if="currencies.length" v-model="currency" :items="currencies" :aria-label="t('ticketSales.currency')" />
			</div>
			<ZListingError v-if="error" :message="t('ticketSales.error')" @retry="refresh()" />
			<UCard v-else-if="loading" aria-busy="true">
				<USkeleton v-for="index in 5" :key="index" class="my-3 h-8 w-full" />
			</UCard>
			<UCard v-else-if="!filtered.length" class="text-center text-muted">{{ t('pages.salesDashboardNoData') }}</UCard>
			<template v-else>
				<dl class="grid grid-cols-2 gap-3 lg:grid-cols-4">
					<div v-for="stat in stats" :key="stat.label" class="rounded-lg border border-default bg-default p-4">
						<dt class="text-sm text-muted">{{ stat.label }}</dt>
						<dd class="mt-1 font-semibold tabular-nums text-highlighted lg:text-xl">{{ stat.value }}</dd>
					</div>
				</dl>
				<UCard :ui="{ body: 'p-0 sm:p-0' }">
					<UTable :data="rows" :columns="columns" :ui="{ root: 'overflow-auto', th: 'whitespace-nowrap', td: 'tabular-nums whitespace-nowrap' }" />
				</UCard>
				<ZPagination v-if="filtered.length > pageSize" :page="page" :items-per-page="pageSize" :total="filtered.length" @update:page="page = $event" />
			</template>
			<p class="text-sm text-muted">{{ t('ticketSales.scope') }}</p>
		</div>
	</ZPagePanel>
</template>

<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui';
import { sub } from 'date-fns';
import { formatCurrency, getFormattedDate } from 'yeppi-common';
import type { Range } from '~/utils/interface';

interface TicketSale {
	event_id: string;
	event_name: string;
	ticket_type_id: string;
	ticket_type: string;
	currency_code: string;
	sold: number;
	refunded: number;
	sales: number;
	refunds: number;
	net: number;
}

const { t } = useI18n();
const route = useRoute();
const allowed = useCanManageSponsors();
useHead({ title: () => t('ticketSales.title') });

function initialDate(value: unknown, fallback: Date) {
	if (typeof value !== 'string') return fallback;
	const date = new Date(value + 'T00:00:00');
	return Number.isFinite(date.getTime()) ? date : fallback;
}

const range = shallowRef<Range>({
	start: initialDate(route.query.start_date, sub(new Date(), { days: 7 })),
	end: initialDate(route.query.end_date, new Date()),
});
const query = computed(() => ({
	start_date: getFormattedDate(range.value.start!, 'yyyy-MM-dd'),
	end_date: getFormattedDate(range.value.end ?? range.value.start!, 'yyyy-MM-dd'),
}));
const { data, status, error, refresh } = await useAsyncData(
	'ticket-sales-report',
	async () => {
		if (!allowed.value) return [];
		const result = await $fetch<{ rows: TicketSale[] }>('/merchant/events/ticket-sales', { query: query.value });
		return result.rows;
	},
	{ server: false, watch: [allowed, query], default: () => [] },
);
const loading = computed(() => status.value === 'idle' || status.value === 'pending');
const currencies = computed(() => [...new Set(data.value.map(row => row.currency_code))]);
const currency = ref('');
watch(currencies, (codes) => {
	if (!codes.includes(currency.value)) currency.value = codes[0] ?? '';
}, { immediate: true });

const search = ref('');
const page = ref(1);
const pageSize = 25;
const filtered = computed(() => {
	const term = search.value.trim().toLowerCase();
	return data.value.filter(row => row.currency_code === currency.value && [row.event_name, row.ticket_type].some(name => name.toLowerCase().includes(term)));
});
watch(filtered, () => {
	page.value = 1;
});
const rows = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));
const stats = computed(() => {
	const total = filtered.value.reduce((sum, row) => {
		sum.sold += row.sold;
		sum.refunded += row.refunded;
		sum.sales += Math.round(row.sales * 100);
		sum.net += Math.round(row.net * 100);
		return sum;
	}, { sold: 0, refunded: 0, sales: 0, net: 0 });
	return [
		{ label: t('ticketSales.sold'), value: total.sold },
		{ label: t('ticketSales.refunded'), value: total.refunded },
		{ label: t('ticketSales.sales'), value: formatCurrency(total.sales / 100, currency.value) },
		{ label: t('ticketSales.net'), value: formatCurrency(total.net / 100, currency.value) },
	];
});
const columns = computed<TableColumn<TicketSale>[]>(() => [
	{ accessorKey: 'event_name', header: t('ticketSales.event') },
	{ accessorKey: 'ticket_type', header: t('ticketSales.type') },
	{ accessorKey: 'sold', header: t('ticketSales.sold') },
	{ accessorKey: 'refunded', header: t('ticketSales.refunded') },
	...(['sales', 'refunds', 'net'] as const).map(key => ({
		accessorKey: key,
		header: t('ticketSales.' + key),
		cell: ({ row }: { row: { original: TicketSale } }) => formatCurrency(row.original[key], row.original.currency_code),
	})),
]);

function exportCsv() {
	const fields = ['event_id', 'event_name', 'ticket_type_id', 'ticket_type', 'currency_code', 'sold', 'refunded', 'sales', 'refunds', 'net'] as const;
	const lines = filtered.value.map(row => fields.map(field => {
		const value = row[field];
		if (typeof value === 'number') return String(value);
		const safe = /^[\s]*[=+@-]/.test(value) ? '\'' + value : value;
		return '"' + safe.replaceAll('"', '""') + '"';
	}).join(','));
	const blob = new Blob(['\uFEFF', [fields.join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
	const link = document.createElement('a');
	link.href = URL.createObjectURL(blob);
	link.download = ['ticket_sales', currency.value, query.value.start_date, query.value.end_date].join('_') + '.csv';
	link.click();
	URL.revokeObjectURL(link.href);
}
</script>
