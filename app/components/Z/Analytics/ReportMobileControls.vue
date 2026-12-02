<template>
	<div v-if="!desktop" class="space-y-2 lg:hidden">
		<ZListingFilterDrawer
			v-model:open="filtersOpen"
			:count="activeFilters.length"
			:loading="loading"
			:apply-label="t('analyticsMobile.applyFilters')"
			@clear="resetDraft"
			@apply="emit('applyFilters', draft)"
		>
			<div class="space-y-1.5">
				<p class="text-sm font-medium">{{ t('components.filter.dateRange') }}</p>
				<ZDateRange v-model="draft.date_range" />
			</div>
			<div v-if="fields.includes('status')" class="space-y-1.5">
				<p class="text-sm font-medium">{{ t('components.filter.status') }}</p>
				<USelect
					:model-value="draft.status ?? 'All'"
					:items="orderStatuses"
					:aria-label="t('components.filter.status')"
					class="min-h-11 w-full"
					@update:model-value="draft.status = orderStatusValues.find((status) => status === $event)"
				/>
			</div>
			<div v-if="fields.includes('item_status')" class="space-y-1.5">
				<p class="text-sm font-medium">{{ t('components.filter.itemStatus') }}</p>
				<USelect
					:model-value="draft.item_status ?? 'All'"
					:items="itemStatuses"
					:aria-label="t('components.filter.itemStatus')"
					class="min-h-11 w-full"
					@update:model-value="draft.item_status = itemStatusValues.find((status) => status === $event)"
				/>
			</div>
			<div v-if="fields.includes('payment_status')" class="space-y-1.5">
				<p class="text-sm font-medium">{{ t('components.filter.paymentStatus') }}</p>
				<USelect
					:model-value="draft.payment_status ?? 'All'"
					:items="paymentStatuses"
					:aria-label="t('components.filter.paymentStatus')"
					class="min-h-11 w-full"
					@update:model-value="draft.payment_status = $event === 'All' ? undefined : $event"
				/>
			</div>
		</ZListingFilterDrawer>
		<p v-if="activeFilters.length" class="text-xs text-muted wrap-anywhere">{{ activeFilters.join(' · ') }}</p>
		<ZListingActions
			export-enabled
			:exporting="exporting"
			:export-disabled="loading || loadFailed || noResults"
			:export-hint="noResults ? t('analyticsMobile.noRowsToExport') : undefined"
			:summary="loading ? t('common.loading') : !loadFailed ? t('pages.showingToOf', { ...resultRange, total }) : undefined"
			:page-size="pageSize"
			:loading="loading"
			@export="emit('export')"
			@update:page-size="emit('update:pageSize', $event)"
		>
			<template #more>
				<fieldset class="border-t border-default pt-3">
					<legend class="px-1 text-sm font-medium">{{ t('analyticsMobile.visibleFields') }}</legend>
					<UCheckbox
						v-for="option in columnOptions"
						:key="option.key"
						:label="option.label"
						:model-value="selectedColumnKeys.includes(option.key)"
						:disabled="selectedColumnKeys.length === 1 && selectedColumnKeys.includes(option.key)"
						variant="card"
						class="mb-1 min-h-11"
						@update:model-value="toggleColumn(option.key, $event === true)"
					/>
				</fieldset>
			</template>
		</ZListingActions>
	</div>
</template>

<script lang="ts" setup>
import { subDays } from 'date-fns';
import { useMediaQuery } from '@vueuse/core';
import { OrderStatus, OrderItemStatus } from 'yeppi-common';
import { getOrderStatusOptions, getOrderItemStatusOptions, getPaymentStatusOptions } from '~/utils/options';
import type { AnalyticsReportFilters } from '~/composables/useAnalyticsReportControls';
import { listingRange } from '~/utils/listing-range';
import type { ColumnOption } from '~/utils/table-columns/visibility';

const props = defineProps<{
	filters: AnalyticsReportFilters;
	fields: (Exclude<keyof AnalyticsReportFilters, 'date_range' | 'currency_code'>)[];
	pageSize: number;
	page?: number;
	columnOptions: ColumnOption[];
	loading: boolean;
	loadFailed?: boolean;
	exporting: boolean;
	total: number;
}>();

const emit = defineEmits<{
	'applyFilters': [filters: AnalyticsReportFilters];
	'update:pageSize': [size: number];
	'export': [];
}>();

const selectedColumnKeys = defineModel<string[]>('selectedColumnKeys', { required: true });
const filtersOpen = defineModel<boolean>('filtersOpen', { required: true });
const draft = ref<AnalyticsReportFilters>({ ...props.filters, date_range: { ...props.filters.date_range } });
const { t, locale } = useI18n();
const resultRange = computed(() => listingRange(props.page ?? 1, props.pageSize, props.total));
const desktop = useMediaQuery('(min-width: 1024px)', { ssrWidth: 1024 });
const orderStatusValues = Object.values(OrderStatus);
const itemStatusValues = Object.values(OrderItemStatus);
const noResults = computed(() => !props.loading && !props.loadFailed && !props.exporting && props.total === 0);
const orderStatuses = computed(() => getOrderStatusOptions(t));
const itemStatuses = computed(() => getOrderItemStatusOptions(t));
const paymentStatuses = computed(() => [{ label: t('options.all'), value: 'All' as const }, ...getPaymentStatusOptions(t)]);

watch(filtersOpen, (open) => {
	if (open) draft.value = { ...props.filters, date_range: { ...props.filters.date_range } };
});

function resetDraft() {
	const today = new Date();
	draft.value.date_range = { start: subDays(today, 14), end: today };
	if (props.fields.includes('status')) draft.value.status = undefined;
	if (props.fields.includes('item_status')) draft.value.item_status = undefined;
	if (props.fields.includes('payment_status')) draft.value.payment_status = undefined;
	draft.value.currency_code = 'MYR';
}

const activeFilters = computed(() => {
	const { start, end } = props.filters.date_range;
	const year = new Date().getFullYear();
	const includeYear = [start, end].some((date) => date && date.getFullYear() !== year);
	const formatter = new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: includeYear ? 'numeric' : undefined });
	const date = start && end && start <= end
		? formatter.formatRange(start, end)
		: [start, end].filter((value) => value !== undefined).map((value) => formatter.format(value)).join(' – ');
	return [
		date,
		props.fields.includes('status') ? orderStatuses.value.find(({ value }) => value === props.filters.status)?.label : undefined,
		props.fields.includes('item_status') ? itemStatuses.value.find(({ value }) => value === props.filters.item_status)?.label : undefined,
		props.fields.includes('payment_status') ? paymentStatuses.value.find(({ value }) => value === props.filters.payment_status)?.label : undefined,
		props.filters.currency_code !== 'MYR' ? props.filters.currency_code : undefined,
	].filter(Boolean);
});


function toggleColumn(key: string, checked: boolean) {
	selectedColumnKeys.value = checked
		? [...new Set([...selectedColumnKeys.value, key])]
		: selectedColumnKeys.value.filter((selected) => selected !== key);
}
</script>
