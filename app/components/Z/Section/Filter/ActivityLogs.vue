<template>
	<div class="flex w-full min-w-0 flex-col gap-2">
		<div class="flex w-full min-w-0 flex-wrap items-end gap-2">
			<div class="hidden shrink-0 flex-col gap-1.5 lg:flex">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300">{{ t('components.filter.dateRange') }}</label>
				<ZDateRange :model-value="filters.date_range" @update:model-value="activityLogStore.setDateRange" />
			</div>

			<div class="flex min-w-0 flex-1 flex-col gap-1.5 lg:min-w-48 lg:basis-64">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300">{{ t('components.filter.search') }}</label>
				<UInput
					:model-value="filters.query"
					:placeholder="t('components.filter.searchActivityLogs')"
					:icon="ICONS.SEARCH_ROUNDED"
					@update:model-value="activityLogStore.setSearch"
				/>
			</div>

			<div class="hidden w-44 shrink-0 flex-col gap-1.5 lg:flex">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300">{{ t('table.action') }}</label>
				<USelect
					:model-value="actionSelectValue"
					:items="actionItems"
					value-attribute="value"
					color="neutral"
					variant="outline"
					class="w-full"
					:ui="{ trailingIcon: 'group-data-[state=open]:rotate-180 transition-transform' }"
					@update:model-value="onActionChange"
				/>
			</div>

			<div class="hidden w-44 shrink-0 flex-col gap-1.5 lg:flex">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300">{{ t('table.actor') }}</label>
				<USelect
					:model-value="actorTypeSelectValue"
					:items="actorTypeItems"
					value-attribute="value"
					color="neutral"
					variant="outline"
					class="w-full"
					:ui="{ trailingIcon: 'group-data-[state=open]:rotate-180 transition-transform' }"
					@update:model-value="onActorTypeChange"
				/>
			</div>

			<div class="hidden w-44 shrink-0 flex-col gap-1.5 lg:flex">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300">{{ t('table.source') }}</label>
				<USelect
					:model-value="sourceSelectValue"
					:items="sourceItems"
					value-attribute="value"
					color="neutral"
					variant="outline"
					class="w-full"
					:ui="{ trailingIcon: 'group-data-[state=open]:rotate-180 transition-transform' }"
					@update:model-value="onSourceChange"
				/>
			</div>

			<div class="hidden w-44 shrink-0 flex-col gap-1.5 lg:flex">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300">{{ t('table.visibility') }}</label>
				<USelect
					:model-value="visibilitySelectValue"
					:items="visibilityItems"
					value-attribute="value"
					color="neutral"
					variant="outline"
					class="w-full"
					:ui="{ trailingIcon: 'group-data-[state=open]:rotate-180 transition-transform' }"
					@update:model-value="onVisibilityChange"
				/>
			</div>

			<div class="lg:hidden">
				<ZListingFilterDrawer v-model:open="mobileFiltersOpen" :count="mobileFilterCount" :loading="loading" @clear="resetDraft" @apply="applyMobileFilters">
					<UFormField :label="t('components.filter.dateRange')">
						<ZDateRange v-model="draft.date_range" />
					</UFormField>
					<UFormField :label="t('table.action')">
						<USelect v-model="draft.action" :items="actionItems" class="min-h-11 w-full" />
					</UFormField>
					<UFormField :label="t('table.actor')">
						<USelect v-model="draft.actor_type" :items="actorTypeItems" class="min-h-11 w-full" />
					</UFormField>
					<UFormField :label="t('table.source')">
						<USelect v-model="draft.source" :items="sourceItems" class="min-h-11 w-full" />
					</UFormField>
					<UFormField :label="t('table.visibility')">
						<USelect v-model="draft.visibility" :items="visibilityItems" class="min-h-11 w-full" />
					</UFormField>
				</ZListingFilterDrawer>
			</div>

			<div class="hidden shrink-0 items-end gap-2 lg:flex">
				<div class="flex gap-2">
					<UButton variant="outline" color="neutral" :disabled="is_loading" @click="activityLogStore.clearFilters">
						<UIcon name="i-heroicons-arrow-path" class="w-4 h-4" />
						{{ t('components.filter.clear') }}
					</UButton>
					<UButton color="primary" :disabled="is_loading" :loading="is_loading" @click="activityLogStore.refreshListing">
						<UIcon :name="ICONS.SEARCH_ROUNDED" class="w-4 h-4" />
						{{ t('components.filter.search') }}
					</UButton>
				</div>
			</div>
		</div>

		<div v-if="hasActiveFilters" class="hidden flex-wrap gap-2 items-center lg:flex">
			<span class="text-xs text-gray-600 dark:text-gray-400">{{ t('components.filter.activeFilters') }}</span>
			<UBadge v-if="hasDateFilter" color="primary" variant="subtle" size="sm" @click="clearFilter('date')">
				{{ t('components.filter.date') }}: {{ formatDateRange(filters.date_range) }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
			<UBadge v-if="filters.query" color="info" variant="subtle" size="sm" @click="activityLogStore.setSearch('')">
				{{ t('components.filter.search') }}: {{ filters.query }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
			<UBadge v-if="filters.action" color="warning" variant="subtle" size="sm" @click="activityLogStore.setAction(undefined)">
				{{ t('table.action') }}: {{ getActivityLogActionLabel(t, filters.action) }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
			<UBadge v-if="filters.actor_type" color="neutral" variant="subtle" size="sm" @click="activityLogStore.setActorType(undefined)">
				{{ t('table.actor') }}: {{ getActivityLogActorTypeLabel(t, filters.actor_type) }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
			<UBadge v-if="filters.source" color="neutral" variant="subtle" size="sm" @click="activityLogStore.setSource(undefined)">
				{{ t('table.source') }}: {{ getActivityLogSourceLabel(t, filters.source) }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
			<UBadge v-if="filters.visibility" color="neutral" variant="subtle" size="sm" @click="activityLogStore.setVisibility(undefined)">
				{{ t('table.visibility') }}: {{ getActivityLogVisibilityLabel(t, filters.visibility) }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
		</div>
	</div>
</template>

<script lang="ts" setup>
import { format, subDays } from 'date-fns';
import { ICONS } from '~/utils/icons';
import {
	ACTIVITY_LOG_FILTER_ALL,
	getActivityLogActionLabel,
	getActivityLogActionOptions,
	getActivityLogActorTypeLabel,
	getActivityLogActorTypeOptions,
	getActivityLogSourceLabel,
	getActivityLogSourceOptions,
	getActivityLogVisibilityLabel,
	getActivityLogVisibilityOptions,
} from '~/utils/options';
import type { ActivityLogAction, ActivityLogActorType, ActivityLogSource, ActivityLogVisibility } from '~/utils/types/activity-log';
import type { Range } from '~/utils/interface';

const { t } = useI18n();
const activityLogStore = useActivityLogStore();
const { filters, loading } = storeToRefs(activityLogStore);

const is_loading = computed(() => loading.value);

const actionItems = computed(() => getActivityLogActionOptions(t));
const actorTypeItems = computed(() => getActivityLogActorTypeOptions(t));
const sourceItems = computed(() => getActivityLogSourceOptions(t));
const visibilityItems = computed(() => getActivityLogVisibilityOptions(t));

const actionSelectValue = computed(() => filters.value.action ?? ACTIVITY_LOG_FILTER_ALL);
const actorTypeSelectValue = computed(() => filters.value.actor_type ?? ACTIVITY_LOG_FILTER_ALL);
const sourceSelectValue = computed(() => filters.value.source ?? ACTIVITY_LOG_FILTER_ALL);
const visibilitySelectValue = computed(() => filters.value.visibility ?? ACTIVITY_LOG_FILTER_ALL);

const hasDateFilter = computed(() => filters.value.date_range && (filters.value.date_range.start || filters.value.date_range.end));
const mobileFiltersOpen = ref(false);
type All = typeof ACTIVITY_LOG_FILTER_ALL;
const draft = ref<{
	date_range: Range;
	action: ActivityLogAction | All;
	actor_type: ActivityLogActorType | All;
	source: ActivityLogSource | All;
	visibility: ActivityLogVisibility | All;
}>({
	date_range: { ...filters.value.date_range },
	action: ACTIVITY_LOG_FILTER_ALL,
	actor_type: ACTIVITY_LOG_FILTER_ALL,
	source: ACTIVITY_LOG_FILTER_ALL,
	visibility: ACTIVITY_LOG_FILTER_ALL,
});
const mobileFilterCount = computed(() => [hasDateFilter.value, filters.value.action, filters.value.actor_type, filters.value.source, filters.value.visibility].filter(Boolean).length);

watch(mobileFiltersOpen, (open) => {
	if (!open) return;
	draft.value = {
		date_range: { ...filters.value.date_range },
		action: actionSelectValue.value,
		actor_type: actorTypeSelectValue.value,
		source: sourceSelectValue.value,
		visibility: visibilitySelectValue.value,
	};
});

function resetDraft() {
	const today = new Date();
	draft.value = {
		date_range: { start: subDays(today, 30), end: today },
		action: ACTIVITY_LOG_FILTER_ALL,
		actor_type: ACTIVITY_LOG_FILTER_ALL,
		source: ACTIVITY_LOG_FILTER_ALL,
		visibility: ACTIVITY_LOG_FILTER_ALL,
	};
}

function applyMobileFilters() {
	mobileFiltersOpen.value = false;
	void activityLogStore.applyListingFilters({
		date_range: draft.value.date_range,
		action: draft.value.action === ACTIVITY_LOG_FILTER_ALL ? undefined : draft.value.action,
		actor_type: draft.value.actor_type === ACTIVITY_LOG_FILTER_ALL ? undefined : draft.value.actor_type,
		source: draft.value.source === ACTIVITY_LOG_FILTER_ALL ? undefined : draft.value.source,
		visibility: draft.value.visibility === ACTIVITY_LOG_FILTER_ALL ? undefined : draft.value.visibility,
	});
}

const hasActiveFilters = computed(
	() => filters.value.query || filters.value.action || filters.value.actor_type || filters.value.source || filters.value.visibility || hasDateFilter.value,
);

const formatDateRange = (range: Range) => {
	if (!range) return '';
	const startDate = range.start ? format(new Date(range.start), 'dd/MM/yyyy') : '';
	const endDate = range.end ? format(new Date(range.end), 'dd/MM/yyyy') : '';
	if (startDate && endDate) {
		return `${startDate} - ${endDate}`;
	}
	return startDate || endDate;
};

const onActionChange = (value: string) => {
	void activityLogStore.setAction(value === ACTIVITY_LOG_FILTER_ALL ? undefined : (value as ActivityLogAction));
};

const onActorTypeChange = (value: string) => {
	void activityLogStore.setActorType(value === ACTIVITY_LOG_FILTER_ALL ? undefined : (value as ActivityLogActorType));
};

const onSourceChange = (value: string) => {
	void activityLogStore.setSource(value === ACTIVITY_LOG_FILTER_ALL ? undefined : (value as ActivityLogSource));
};

const onVisibilityChange = (value: string) => {
	void activityLogStore.setVisibility(value === ACTIVITY_LOG_FILTER_ALL ? undefined : (value as ActivityLogVisibility));
};

const clearFilter = (filterKey: string) => {
	if (filterKey === 'date') void activityLogStore.setDateRange({});
};
</script>
