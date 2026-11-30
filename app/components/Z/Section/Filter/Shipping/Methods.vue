<template>
	<div class="flex w-full min-w-0 flex-col gap-2">
		<div class="flex w-full min-w-0 items-end gap-2 lg:flex-wrap">
			<div class="flex min-w-0 flex-1 lg:min-w-48 lg:basis-64 flex-col gap-1.5">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300 max-lg:sr-only">{{ t('components.filter.searchLabel') }}</label>
				<ZFilterSearchInput v-model="filter.query" :placeholder="t('components.filter.searchShippingMethods')" @input="debouncedSearch" @search="search" @clear="clearFilter('query')" />
			</div>

			<div class="hidden lg:flex w-24 shrink-0 flex-col gap-1 sm:w-36 lg:w-44 lg:gap-1.5">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300 max-lg:sr-only">{{ t('components.filter.status') }}</label>
				<USelect
					:aria-label="t('components.filter.status')"
					:model-value="statusSelectValue"
					:items="statusItems"
					value-attribute="value"
					color="neutral"
					variant="outline"
					class="w-full"
					:ui="{ trailingIcon: 'group-data-[state=open]:rotate-180 transition-transform' }"
					@update:model-value="onStatusChange"
				/>
			</div>

			<div class="lg:hidden">
				<ZListingFilterDrawer v-model:open="mobileFiltersOpen" :count="Number(Boolean(filter.status))" :loading="is_loading" @clear="resetDraft" @apply="applyMobileFilters">
					<UFormField :label="t('components.filter.status')">
						<USelect v-model="draftStatus" :items="statusItems" class="min-h-11 w-full" />
					</UFormField>
				</ZListingFilterDrawer>
			</div>

			<div class="hidden shrink-0 items-end gap-2 lg:flex">
				<div class="flex gap-2">
					<UButton variant="outline" color="neutral" :disabled="is_loading" @click="clearFilters">
						<UIcon name="i-heroicons-arrow-path" class="w-4 h-4" />
						{{ t('components.filter.clear') }}
					</UButton>
					<UButton color="primary" :disabled="is_loading" :loading="is_loading" @click="search">
						<UIcon :name="ICONS.SEARCH_ROUNDED" class="w-4 h-4" />
						{{ t('components.filter.search') }}
					</UButton>
				</div>
			</div>
		</div>

		<div v-if="hasActiveFilters" class="hidden flex-wrap items-center gap-2 lg:flex">
			<span class="text-xs text-gray-600 dark:text-gray-400">{{ t('components.filter.activeFilters') }}</span>
			<UBadge v-if="filter.query" color="info" variant="subtle" size="sm" @click="clearFilter('query')">
				{{ t('components.filter.search') }}: {{ filter.query }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
			<UBadge v-if="filter.status" color="success" variant="subtle" size="sm" @click="clearFilter('status')">
				{{ t('components.filter.status') }}: {{ capitalizeFirstLetter(filter.status) }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
		</div>
	</div>
</template>

<script lang="ts" setup>
import { ICONS } from '~/utils/icons';

const { t } = useI18n();
const shippingStore = useShippingMethodStore();
const { filter } = storeToRefs(shippingStore);

const is_loading = computed(() => shippingStore.loading);
const searchTimeout = ref<ReturnType<typeof setTimeout> | null>(null);

const STATUS_FILTER_ALL = 'all' as const;

const statusItems = computed(() => [
	{ label: t('options.all'), value: STATUS_FILTER_ALL },
	{ label: t('common.active'), value: 'active' },
	{ label: t('common.inactive'), value: 'inactive' },
]);

/** Maps store filter to USelect (never use '' — reserved for clearing the select). */
const statusSelectValue = computed(() => filter.value.status ?? STATUS_FILTER_ALL);

const hasActiveFilters = computed(() => filter.value.query || filter.value.status);

const search = async () => {
	if (searchTimeout.value) clearTimeout(searchTimeout.value);
	searchTimeout.value = null;
	filter.value.current_page = 1;
	await shippingStore.getShippingMethods();
};

const debouncedSearch = () => {
	if (searchTimeout.value) {
		clearTimeout(searchTimeout.value);
	}
	searchTimeout.value = setTimeout(() => {
		void search();
	}, 500);
};

const onStatusChange = async (value: string | undefined) => {
	if (!value || value === STATUS_FILTER_ALL) {
		filter.value.status = undefined;
	} else {
		filter.value.status = value as 'active' | 'inactive';
	}
	await search();
};

const clearFilters = async () => {
	filter.value.query = '';
	filter.value.status = undefined;
	filter.value.current_page = 1;
	await shippingStore.getShippingMethods();
};

const clearFilter = async (filterKey: string) => {
	if (filterKey === 'query') {
		filter.value.query = '';
	} else if (filterKey === 'status') {
		filter.value.status = undefined;
	}
	filter.value.current_page = 1;
	await shippingStore.getShippingMethods();
};

const mobileFiltersOpen = ref(false);
const draftStatus = ref<string>(STATUS_FILTER_ALL);

watch(mobileFiltersOpen, (open) => {
	if (!open) return;
	draftStatus.value = statusSelectValue.value;
});

function resetDraft() {
	draftStatus.value = STATUS_FILTER_ALL;
}

function applyMobileFilters() {
	mobileFiltersOpen.value = false;
	void onStatusChange(draftStatus.value);
}

onUnmounted(() => {
	if (searchTimeout.value) {
		clearTimeout(searchTimeout.value);
	}
});
</script>

<style scoped></style>
