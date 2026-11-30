<template>
	<ZPagePanel id="analytics-sales-payments" desktop-toolbar :title="t('pages.analyticsSalesPayments')" back-to="/analytics/sales">
		<template #toolbar>
			<ZSectionFilterSaleSummPayments />
		</template>

		<div class="min-w-0 space-y-3 lg:space-y-6">
			<ZAnalyticsReportMobileControls
				:load-failed="Boolean(salesSummStore.salePaymentListError)"
				v-model:filters-open="filtersOpen"
				v-model:selected-column-keys="selectedColumnKeys"
				:filters="sale_summ_payments.filter"
				:fields="['status', 'payment_status']"
				:page-size="sale_summ_payments.page_size"
				:page="sale_summ_payments.current_page"
				:column-options="columnOptions"
				:loading="sale_summ_payments.loading"
				:exporting="sale_summ_payments.exporting"
				:total="sale_summ_payments.total_data"
				@apply-filters="applyMobileFilters"
				@update:page-size="setMobilePageSize"
				@export="salesSummStore.exportSalePaymentSummary('matching')"
			/>
			<ZTableToolbar
				v-model="sale_summ_payments.page_size"
				v-model:selected-column-keys="selectedColumnKeys"
				:page-size-options="options_page_size"
				:export-enabled="true"
				:exporting="sale_summ_payments.exporting"
				:column-options="columnOptions"
				class="max-lg:hidden"
				@update:model-value="updatePageSize"
				@export="salesSummStore.exportSalePaymentSummary('matching')"
			/>

			<ZListingError v-if="salesSummStore.salePaymentListError" :message="salesSummStore.salePaymentListError" @retry="salesSummStore.getSalePaymentSummary()" />
			<template v-else>
				<UCard
					v-if="groupedByDate.length === 0"
					class="overflow-hidden"
					:ui="{
						header: 'bg-elevated/40 px-3 py-2 lg:px-6 lg:py-3',
						body: 'p-0 sm:p-0',
					}"
				>
					<ZAnalyticsReportTable role="region" tabindex="0" :aria-label="t('portalMobile.reportTable')" :data="[]" :columns="visibleColumns" :column-options="columnOptions" :primary-keys="['payment_type_desc', 'status', 'payment_amt', 'total_txns']" :sortable-keys="['payment_type_desc', 'status', 'payment_amt', 'total_txns']" :empty-title="t('pages.noSalesPaymentSummaryFound')" :loading="loading" :ui="salesPaymentTableUi" @edit-filters="filtersOpen = true">
						<template #empty>
							<div class="flex flex-col items-center justify-center py-12 gap-3">
								<UIcon :name="ICONS.REPORT_SALES" class="w-12 h-12 text-gray-400" />
								<p class="text-sm text-gray-600 dark:text-gray-400">{{ t('pages.noSalesPaymentSummaryFound') }}</p>
								<p class="text-xs text-gray-500 dark:text-gray-500">{{ t('pages.tryAdjustingFilters') }}</p>
							</div>
						</template>
					</ZAnalyticsReportTable>
				</UCard>

				<UCard
					v-for="group in groupedByDate"
					:key="group.date"
					class="overflow-hidden"
					:ui="{
						header: 'bg-elevated/40 px-3 py-2 lg:px-6 lg:py-3',
						body: 'p-0 sm:p-0',
					}"
				>
					<template #header>
						<ZAnalyticsItemDateSummary
							:date="group.date"
							:primary-count="group.total_txns"
							:primary-stat-label="t('table.totalTransactions')"
							:active-qty="group.active_qty"
							:voided-qty="group.voided_qty"
							:net-amt="group.net_amt"
							:currency-code="group.currency_code"
						/>
					</template>

					<ZAnalyticsReportTable :data="group.items" :columns="visibleColumns" :column-options="columnOptions" :primary-keys="['payment_type_desc', 'status', 'payment_amt', 'total_txns']" :sortable-keys="['payment_type_desc', 'status', 'payment_amt', 'total_txns']" :loading="loading" :ui="salesPaymentTableUi" />
				</UCard>

				<div v-if="data.length > 0 || sale_summ_payments.current_page > 1" class="section-pagination">
					<ZPagination :page="current_page" :items-per-page="sale_summ_payments.page_size" :total="sale_summ_payments.total_data" @update:page="updatePage" />
				</div>
			</template>
		</div>
	</ZPagePanel>
</template>

<script lang="ts" setup>
import { OrderStatus } from 'yeppi-common';
import { getSummPaymentColumns, SUMM_PAYMENT_COLUMN_LABELS } from '~/utils/table-columns';
import { columnOptionsFromLabelMap } from '~/utils/table-columns/visibility';
import { options_page_size } from '~/utils/options';
import { ICONS } from '~/utils/icons';

const { t } = useI18n();
const summ_payment_columns = computed(() => getSummPaymentColumns(t));
const columnOptions = computed(() => columnOptionsFromLabelMap(t, SUMM_PAYMENT_COLUMN_LABELS));
const { selectedColumnKeys, visibleColumns } = useTableColumnVisibility(summ_payment_columns, columnOptions);
useHead({ title: () => t('pages.salePaymentSummary') });

onMounted(async () => {
	await salesSummStore.getSalePaymentSummary();
});

const salesSummStore = useSummSaleStore();
const { sale_summ_payments, loading } = storeToRefs(salesSummStore);
const { filtersOpen, applyMobileFilters, setMobilePageSize } = useAnalyticsReportControls(sale_summ_payments, salesSummStore.getSalePaymentSummary);
const salesPaymentTableUi = {
	root: 'relative w-full overflow-auto',
	base: 'w-full',
	th: 'whitespace-nowrap',
	td: 'whitespace-nowrap',
	tfoot: 'bg-elevated/50 border-t border-default',
} as const;

const data = computed(() => sale_summ_payments.value.data);
const current_page = computed({
	get: () => sale_summ_payments.value.current_page,
	set: (page: number) => {
		sale_summ_payments.value.current_page = page;
	},
});

const groupedByDate = computed(() => {
	const grouped: { [key: string]: (typeof data.value)[0][] } = {};

	data.value.forEach((item) => {
		const date = new Date(item.biz_date).toISOString().split('T')[0] as string;
		if (!grouped[date]) {
			grouped[date] = [];
		}
		grouped[date].push(item);
	});

	return Object.entries(grouped).map(([date, items]) => {
		const totals = items.reduce(
			(acc, item) => {
				acc.total_txns += item.total_txns;
				acc.net_amt += item.payment_amt;
				acc.currency_code = item.currency_code;

				if (item.status === OrderStatus.REFUNDED) {
					acc.voided_qty += item.total_txns;
				} else {
					acc.active_qty += item.total_txns;
				}

				return acc;
			},
			{ total_txns: 0, net_amt: 0, voided_qty: 0, active_qty: 0, currency_code: 'MYR' },
		);

		return {
			date,
			items,
			...totals,
		};
	});
});

const updatePage = async (page: number) => {
	sale_summ_payments.value.current_page = page;
	await salesSummStore.getSalePaymentSummary();
};

const updatePageSize = async (size: number) => {
	sale_summ_payments.value.page_size = size;

	if (sale_summ_payments.value.page_size > sale_summ_payments.value.total_data) {
		sale_summ_payments.value.current_page = 1;
		return;
	}

	await salesSummStore.getSalePaymentSummary();
};
</script>

<style scoped>
/* `tr:last-child` would wrongly match the last tbody row; footer lives in tfoot */
:deep(tfoot tr) {
	background-color: var(--ui-bg-muted);
	border-top: 2px solid rgb(209 213 219);
}

:deep(table) {
	table-layout: fixed;
	width: 100%;
}

:deep(th:nth-child(1)),
:deep(td:nth-child(1)) {
	width: 35%;
}

:deep(th:nth-child(2)),
:deep(td:nth-child(2)) {
	width: 20%;
}

:deep(th:nth-child(3)),
:deep(td:nth-child(3)) {
	width: 22.5%;
}

:deep(th:nth-child(4)),
:deep(td:nth-child(4)) {
	width: 22.5%;
}
</style>
