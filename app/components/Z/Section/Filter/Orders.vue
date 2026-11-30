<template>
	<div class="flex w-full min-w-0 flex-col gap-2">
		<!-- Compact Filter Grid -->
		<div class="flex w-full min-w-0 flex-wrap items-end gap-2">
			<!-- Date Range Filter -->
			<div class="hidden shrink-0 flex-col gap-1.5 lg:flex">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300">{{ t('components.filter.dateRange') }}</label>
				<ZDateRange :model-value="filters.dateRange" @update:model-value="orderStore.setDateRange" />
			</div>

			<ZSectionFilterStatuses
				class="hidden w-56 shrink-0 lg:flex"
				show-label
				:label="t('components.filter.status')"
				:model-value="filters.statuses"
				:items="statusItems"
				:get-color="getOrderStatusColor"
				:placeholder="t('components.selectMenu.selectOrderStatus')"
				@update:model-value="onStatuses"
			/>

			<div class="hidden w-48 shrink-0 flex-col gap-1.5 lg:flex">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300">{{ t('table.orderType') }}</label>
				<USelect
					:model-value="orderTypeSelectValue"
					:items="orderTypeItems"
					:aria-label="t('table.orderType')"
					value-attribute="value"
					color="neutral"
					variant="outline"
					class="w-full"
					:ui="orderTypeSelectUi"
					@update:model-value="onOrderType"
				>
					<template #default="{ item }">
						<span class="flex min-w-0 items-center gap-1.5">
							<UIcon v-if="item?.typeIcon" :name="item.typeIcon" class="size-4 shrink-0 text-main" />
							<UBadge :color="item?.color ?? 'neutral'" variant="subtle" size="sm" class="truncate">
								{{ item?.label ?? t('options.all') }}
							</UBadge>
						</span>
					</template>
					<template #item-label="{ item }">
						<span class="inline-flex min-w-0 items-center gap-1.5">
							<UIcon v-if="item.typeIcon" :name="item.typeIcon" class="size-4 shrink-0 text-main" />
							<UBadge :color="item.color ?? 'neutral'" variant="subtle" size="sm" class="truncate">
								{{ item.label }}
							</UBadge>
						</span>
					</template>
				</USelect>
			</div>

			<!-- Order Number Search -->
			<div class="flex min-w-0 flex-1 flex-col gap-1.5 lg:min-w-48 lg:basis-64">
				<label class="text-xs font-medium text-gray-700 max-lg:sr-only dark:text-gray-300" for="order-list-search">{{ t('components.filter.orderNo') }}</label>
				<UInput
					id="order-list-search"
					type="search"
					:model-value="filters.search"
					:placeholder="t('components.filter.searchOrderNo')"
					:icon="ICONS.SEARCH_ROUNDED"
					@update:model-value="orderStore.setSearch"
					@keyup.enter="orderStore.refreshListing"
				/>
			</div>

			<div class="lg:hidden">
				<ZListingFilterDrawer
					v-model:open="mobileFiltersOpen"
					:count="mobileFilterCount"
					:loading="is_loading"
					@clear="clearMobileFilters"
					@apply="applyMobileFilters"
				>
					<UFormField :label="t('components.filter.dateRange')">
						<ZDateRange v-model="draftDateRange" />
					</UFormField>
					<ZSectionFilterStatuses
						:model-value="draftStatuses"
						@update:model-value="draftStatuses = $event as OrderStatus[]"
						show-label
						:label="t('components.filter.status')"
						:items="statusItems"
						:get-color="getOrderStatusColor"
						:placeholder="t('components.selectMenu.selectOrderStatus')"
					/>
					<UFormField :label="t('table.orderType')">
						<USelect v-model="draftOrderType" :items="orderTypeItems" :aria-label="t('table.orderType')" class="min-h-11 w-full" :ui="orderTypeSelectUi">
							<template #default="{ item }">
								<span class="flex min-w-0 items-center gap-1.5">
									<UIcon v-if="item?.typeIcon" :name="item.typeIcon" class="size-4 shrink-0 text-main" />
									<UBadge :color="item?.color ?? 'neutral'" variant="subtle" size="sm" class="truncate">
										{{ item?.label ?? t('options.all') }}
									</UBadge>
								</span>
							</template>
							<template #item-label="{ item }">
								<span class="inline-flex min-w-0 items-center gap-1.5">
									<UIcon v-if="item.typeIcon" :name="item.typeIcon" class="size-4 shrink-0 text-main" />
									<UBadge :color="item.color ?? 'neutral'" variant="subtle" size="sm" class="truncate">
										{{ item.label }}
									</UBadge>
								</span>
							</template>
						</USelect>
					</UFormField>
				</ZListingFilterDrawer>
			</div>

			<!-- Actions -->
			<div class="hidden shrink-0 items-end gap-2 lg:flex">
				<div class="flex gap-2">
					<UButton variant="outline" color="neutral" :disabled="is_loading" @click="orderStore.clearFilters">
						<UIcon name="i-heroicons-arrow-path" class="w-4 h-4" />
						{{ t('components.filter.clear') }}
					</UButton>
					<UButton color="primary" :disabled="is_loading" :loading="is_loading" @click="orderStore.refreshListing">
						<UIcon :name="ICONS.SEARCH_ROUNDED" class="w-4 h-4" />
						{{ t('components.filter.search') }}
					</UButton>
				</div>
			</div>
		</div>

		<!-- Active Filters Display -->
		<div v-if="hasActiveFilters" class="hidden flex-wrap items-center gap-2 lg:flex">
			<span class="text-xs text-gray-600 dark:text-gray-400">{{ t('components.filter.activeFilters') }}</span>
			<UBadge
				v-if="filters.dateRange && (filters.dateRange.start || filters.dateRange.end)"
				color="primary"
				variant="subtle"
				size="sm"
				@click="clearFilter('date')"
			>
				{{ t('components.filter.date') }}: {{ formatDateRange(filters.dateRange) }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
			<UBadge v-if="filters.search" color="info" variant="subtle" size="sm" @click="clearFilter('query')">
				{{ t('components.filter.order') }}: {{ filters.search }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
			<UBadge v-if="hasPartialStatusFilter" color="success" variant="subtle" size="sm" @click="clearFilter('status')">
				{{ t('components.filter.status') }}: {{ statusBadgeLabel }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
			<UBadge v-if="selectedOrderType" :color="selectedOrderType.color" variant="subtle" size="sm" class="cursor-pointer" @click="clearFilter('orderType')">
				<UIcon :name="selectedOrderType.typeIcon" class="size-3.5 shrink-0" />
				{{ selectedOrderType.label }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
			<UBadge v-if="filters.currencyCode && filters.currencyCode !== 'MYR'" color="warning" variant="subtle" size="sm">
				{{ t('components.filter.currency') }}: {{ filters.currencyCode }}
			</UBadge>
		</div>
	</div>
</template>

<script lang="ts" setup>
import { OrderType, type BadgeColor, type OrderStatus } from 'yeppi-common';
import type { Range } from '~/utils/interface';
import { sub, format } from 'date-fns';
import { getDefaultOrderStatuses, getOrderStatusColor, getOrderStatusOptions, isAllOrderStatusesSelected } from '~/utils/options';
import { ICONS } from '~/utils/icons';

const { t } = useI18n();
const orderStore = useOrderStore();
const { filters, loading } = storeToRefs(orderStore);

const is_loading = computed(() => loading.value);
const statusItems = computed(() => getOrderStatusOptions(t).filter((option) => option.value !== 'All'));

const onStatuses = (value: string[]) => {
	orderStore.setStatuses(value as OrderStatus[]);
};

const ORDER_TYPE_FILTER_ALL = 'all';

const orderTypeSelectUi = {
	item: '!items-center',
	itemLabel: 'flex items-center',
	trailingIcon: 'group-data-[state=open]:rotate-180 transition-transform',
};

type OrderTypeFilterItem = {
	label: string;
	value: string;
	/** Not `icon` — USelect renders that field as a second leading icon. */
	typeIcon?: string;
	color: BadgeColor;
};

const orderTypeItems = computed<OrderTypeFilterItem[]>(() => [
	{ label: t('options.all'), value: ORDER_TYPE_FILTER_ALL, color: 'neutral' },
	{
		label: t('components.orderDetail.orderTypePickup'),
		value: OrderType.PICKUP,
		typeIcon: 'i-heroicons-building-storefront',
		color: 'primary',
	},
	{
		label: t('components.orderDetail.orderTypeDelivery'),
		value: OrderType.DELIVERY,
		typeIcon: 'i-heroicons-truck',
		color: 'info',
	},
]);

const orderTypeSelectValue = computed(() => filters.value.orderType ?? ORDER_TYPE_FILTER_ALL);

const selectedOrderType = computed(() => orderTypeItems.value.find((item) => item.value === filters.value.orderType && item.typeIcon));

const onOrderType = (value: string | undefined) => {
	const next = !value || value === ORDER_TYPE_FILTER_ALL ? undefined : (value as OrderType);
	orderStore.setOrderType(next);
};

const mobileFiltersOpen = ref(false);
const draftDateRange = ref<Range>({ ...filters.value.dateRange });
const draftStatuses = ref<OrderStatus[]>([]);
const draftOrderType = ref<string>(ORDER_TYPE_FILTER_ALL);
const mobileFilterCount = computed(
	() =>
		Number(Boolean(filters.value.dateRange.start || filters.value.dateRange.end)) +
		Number(hasPartialStatusFilter.value) +
		Number(Boolean(filters.value.orderType)),
);

watch(mobileFiltersOpen, (open) => {
	if (!open) return;
	draftDateRange.value = { ...filters.value.dateRange };
	draftStatuses.value = [...filters.value.statuses];
	draftOrderType.value = orderTypeSelectValue.value;
});

function clearMobileFilters() {
	const today = new Date();
	draftDateRange.value = { start: sub(today, { days: 14 }), end: today };
	draftStatuses.value = getDefaultOrderStatuses();
	draftOrderType.value = ORDER_TYPE_FILTER_ALL;
}

function applyMobileFilters() {
	mobileFiltersOpen.value = false;
	void orderStore.applyListingFilters({
		dateRange: draftDateRange.value,
		statuses: draftStatuses.value,
		orderType: Object.values(OrderType).find((value) => value === draftOrderType.value),
	});
}

const statusLabelMap = computed(() => {
	const map = new Map<string, string>();
	for (const option of getOrderStatusOptions(t)) {
		map.set(option.value, option.label);
	}
	return map;
});

const hasPartialStatusFilter = computed(() => filters.value.statuses.length > 0 && !isAllOrderStatusesSelected(filters.value.statuses));

const statusBadgeLabel = computed(() => filters.value.statuses.map((status) => statusLabelMap.value.get(status) ?? capitalizeFirstLetter(status)).join(', '));

const hasActiveFilters = computed(() => {
	const hasDateFilter = filters.value.dateRange && (filters.value.dateRange.start || filters.value.dateRange.end);
	return (
		filters.value.search ||
		hasPartialStatusFilter.value ||
		filters.value.orderType ||
		(filters.value.currencyCode && filters.value.currencyCode !== 'MYR') ||
		hasDateFilter
	);
});

const formatDateRange = (range: Range) => {
	if (!range) return '';
	const startDate = range.start ? format(new Date(range.start), 'dd/MM/yyyy') : '';
	const endDate = range.end ? format(new Date(range.end), 'dd/MM/yyyy') : '';
	if (startDate && endDate) {
		return `${startDate} - ${endDate}`;
	}
	return startDate || endDate;
};

const clearFilter = async (filterKey: string) => {
	if (filterKey === 'query') {
		orderStore.setSearch('');
	} else if (filterKey === 'status') {
		orderStore.setStatuses(getDefaultOrderStatuses());
	} else if (filterKey === 'orderType') {
		orderStore.setOrderType(undefined);
	} else if (filterKey === 'date') {
		orderStore.setDateRange({
			start: sub(new Date(), { days: 14 }),
			end: new Date(),
		});
	}
};
</script>

<style scoped></style>
