<template>
	<div class="flex w-full min-w-0 flex-col gap-2">
		<div class="flex w-full min-w-0 flex-wrap items-end gap-2">
			<div class="flex min-w-0 flex-1 basis-full lg:min-w-48 lg:basis-64 flex-col gap-1.5">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300 max-lg:sr-only">{{ t('components.filter.searchLabel') }}</label>
				<ZFilterSearchInput v-model="filter.query" :placeholder="t('components.filter.searchReasons')" @input="debouncedSearch" @search="search" @clear="clearFilter('query')" />
			</div>

			<div class="hidden lg:flex min-w-0 flex-1 flex-col gap-1 lg:w-44 lg:flex-none lg:gap-1.5">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300">{{ t('table.reasonType') }}</label>
				<USelect
					:aria-label="t('table.reasonType')"
					:model-value="typeSelectValue"
					:items="typeItems"
					value-attribute="value"
					color="neutral"
					variant="outline"
					class="w-full"
					:ui="{ trailingIcon: 'group-data-[state=open]:rotate-180 transition-transform' }"
					@update:model-value="onTypeChange"
				/>
			</div>

			<div class="hidden lg:flex min-w-0 flex-1 flex-col gap-1 lg:w-44 lg:flex-none lg:gap-1.5">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300">{{ t('components.filter.status') }}</label>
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
				<ZListingFilterDrawer v-model:open="mobileFiltersOpen" :count="Number(Boolean(filter.type)) + Number(Boolean(filter.status))" :loading="is_loading" @clear="resetDraft" @apply="applyMobileFilters">
					<UFormField :label="t('table.reasonType')">
						<USelect v-model="draftType" :items="typeItems" class="min-h-11 w-full" />
					</UFormField>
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
			<UBadge v-if="filter.type" color="warning" variant="subtle" size="sm" @click="clearFilter('type')">
				{{ t('table.reasonType') }}: {{ typeBadgeLabel }}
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
import { ReasonType } from 'yeppi-common';
import { ICONS } from '~/utils/icons';
import { reasonTypeFilterOptions } from '~/utils/options/reason-type';

const { t } = useI18n();
const reasonStore = useReasonStore();
const { filter } = storeToRefs(reasonStore);

const is_loading = computed(() => reasonStore.loading);
const searchTimeout = ref<ReturnType<typeof setTimeout> | null>(null);

const STATUS_FILTER_ALL = 'all' as const;
const TYPE_FILTER_ALL = 'all' as const;

const statusItems = computed(() => [
	{ label: t('options.all'), value: STATUS_FILTER_ALL },
	{ label: t('common.active'), value: 'active' },
	{ label: t('common.inactive'), value: 'inactive' },
]);

const typeItems = computed(() => reasonTypeFilterOptions(t));

const statusSelectValue = computed(() => filter.value.status ?? STATUS_FILTER_ALL);
const typeSelectValue = computed(() => filter.value.type ?? TYPE_FILTER_ALL);

const typeBadgeLabel = computed(() => {
	if (filter.value.type === ReasonType.RETURN_EXCHANGE) {
		return t('options.reasonType.returnExchange');
	}
	if (filter.value.type === ReasonType.CANCEL_ORDER) {
		return t('options.reasonType.cancelOrder');
	}
	return filter.value.type ?? '';
});

const hasActiveFilters = computed(() => filter.value.query || filter.value.type || filter.value.status);

const search = async () => {
	if (searchTimeout.value) clearTimeout(searchTimeout.value);
	searchTimeout.value = null;
	filter.value.current_page = 1;
	await reasonStore.getReasons();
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
	filter.value.current_page = 1;
	await reasonStore.getReasons();
};

const onTypeChange = async (value: string | undefined) => {
	if (!value || value === TYPE_FILTER_ALL) {
		filter.value.type = undefined;
	} else {
		filter.value.type = value as ReasonType;
	}
	filter.value.current_page = 1;
	await reasonStore.getReasons();
};

const clearFilters = async () => {
	filter.value.query = '';
	filter.value.type = undefined;
	filter.value.status = undefined;
	filter.value.current_page = 1;
	await reasonStore.getReasons();
};

const clearFilter = async (filterKey: string) => {
	if (filterKey === 'query') {
		filter.value.query = '';
	} else if (filterKey === 'status') {
		filter.value.status = undefined;
	} else if (filterKey === 'type') {
		filter.value.type = undefined;
	}
	filter.value.current_page = 1;
	await reasonStore.getReasons();
};

const mobileFiltersOpen = ref(false);
const draftType = ref<string>(TYPE_FILTER_ALL);
const draftStatus = ref<string>(STATUS_FILTER_ALL);

watch(mobileFiltersOpen, (open) => {
	if (!open) return;
	draftType.value = typeSelectValue.value;
	draftStatus.value = statusSelectValue.value;
});

function resetDraft() {
	draftType.value = TYPE_FILTER_ALL;
	draftStatus.value = STATUS_FILTER_ALL;
}

function applyMobileFilters() {
	filter.value.status = draftStatus.value === 'active' || draftStatus.value === 'inactive' ? draftStatus.value : undefined;
	filter.value.type = Object.values(ReasonType).find(type => type === draftType.value);
	mobileFiltersOpen.value = false;
	void search();
}

onUnmounted(() => {
	if (searchTimeout.value) {
		clearTimeout(searchTimeout.value);
	}
});
</script>
