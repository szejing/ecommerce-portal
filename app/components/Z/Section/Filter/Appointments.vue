<template>
	<div class="flex w-full min-w-0 flex-col gap-2">
		<div class="flex w-full min-w-0 flex-wrap items-center gap-2">
			<div class="hidden flex-wrap gap-1.5 lg:flex" role="group" :aria-label="t('components.filter.view')">
				<UButton
					v-for="tab in viewTabs"
					:key="tab.value"
					size="sm"
					:variant="filter.view === tab.value ? 'solid' : 'ghost'"
					:color="filter.view === tab.value ? 'primary' : 'neutral'"
					:icon="tab.icon"
					:label="tab.label"
					:aria-pressed="filter.view === tab.value"
					class="min-h-9"
					@click="selectView(tab.value)"
				/>
			</div>

			<ZDateRange class="hidden shrink-0 lg:flex" :model-value="filters.date_range" hide-presets @update:model-value="appointmentStore.setDateRange" />

			<UInput
				:model-value="filters.query"
				:placeholder="t('components.filter.searchByNamePhone')"
				:aria-label="t('components.filter.searchLabel')"
				:icon="ICONS.SEARCH_ROUNDED"
				type="search"
				class="min-w-0 flex-1 lg:min-w-48 lg:basis-56"
				@update:model-value="setSearch"
			/>
			<div class="lg:hidden">
				<ZListingFilterDrawer v-model:open="filtersOpen" :count="filterCount" @clear="resetDraft" @apply="applyFilters">
					<UFormField :label="t('components.filter.dateRange')">
						<ZDateRange v-model="draftRange" hide-presets />
					</UFormField>
					<slot name="mobile-status" :status="draftStatus" :select="selectDraftStatus" />
				</ZListingFilterDrawer>
			</div>
		</div>

		<div class="flex flex-wrap items-center justify-between gap-2 lg:hidden">
			<USelect
				:model-value="filter.view"
				:items="viewTabs"
				:aria-label="t('components.filter.view')"
				class="min-h-11 w-44 shrink-0"
				@update:model-value="selectView"
			/>
			<slot name="mobile-action" />
		</div>

		<div v-if="hasActiveFilters" class="hidden lg:flex flex-wrap items-center gap-2">
			<span class="text-xs text-gray-600 dark:text-gray-400">{{ t('components.filter.activeFilters') }}</span>
			<UBadge v-if="filters.query" color="info" variant="subtle" size="sm" @click="appointmentStore.setSearch('')">
				{{ t('components.filter.search') }}: {{ filters.query }}
				<UIcon name="i-heroicons-x-mark" class="ml-1 size-3 cursor-pointer" />
			</UBadge>
			<UBadge v-if="filters.status && filters.status !== 'All'" color="success" variant="subtle" size="sm" @click="appointmentStore.setStatus('All')">
				{{ t('components.filter.status') }}: {{ filters.status }}
				<UIcon name="i-heroicons-x-mark" class="ml-1 size-3 cursor-pointer" />
			</UBadge>
		</div>
	</div>
</template>

<script lang="ts" setup>
import { useMediaQuery } from '@vueuse/core';
import { addMonths, endOfMonth, startOfMonth } from 'date-fns';
import type { AppointmentView } from '~/stores/Appointment/Appointment';
import { ICONS } from '~/utils/icons';

const { t } = useI18n();
const viewTabs = computed(() => [
	{ label: t('components.filter.daily'), value: 'daily' as const, icon: 'i-heroicons-calendar-days' },
	{ label: t('components.filter.weekly'), value: 'weekly' as const, icon: 'i-heroicons-calendar' },
	{ label: t('components.filter.monthly'), value: 'monthly' as const, icon: 'i-heroicons-square-3-stack-3d' },
	{ label: t('components.filter.listing'), value: 'listing' as const, icon: 'i-heroicons-list-bullet' },
]);

const appointmentStore = useAppointmentStore();
const { filter, filters } = storeToRefs(appointmentStore);
const status = defineModel<string>('status', { default: 'All' });
const filtersOpen = ref(false);
const draftRange = ref({ ...filters.value.date_range });
const draftStatus = ref(status.value);
const filterCount = computed(() => Number(Boolean(filters.value.date_range.start || filters.value.date_range.end)) + Number(status.value !== 'All'));
watch(filtersOpen, (open) => {
	if (!open) return;
	draftRange.value = { ...filters.value.date_range };
	draftStatus.value = status.value;
});
function selectDraftStatus(value: string) {
	draftStatus.value = value;
}
function resetDraft() {
	const today = new Date();
	draftRange.value = { start: startOfMonth(today), end: endOfMonth(addMonths(today, 2)) };
	draftStatus.value = 'All';
}
function applyFilters() {
	filtersOpen.value = false;
	status.value = draftStatus.value;
	void appointmentStore.setDateRange(draftRange.value);
}
const isDesktop = useMediaQuery('(min-width: 1024px)', { ssrWidth: 1024 });

function setSearch(query: string) {
	if (!isDesktop.value && query.trim() && !filters.value.query.trim()) {
		selectView('listing');
	}
	appointmentStore.setSearch(query);
}

const hasActiveFilters = computed(() => Boolean(filters.value.query) || (filters.value.status && filters.value.status !== 'All'));

const clearFilters = async () => {
	await appointmentStore.clearFilters();
};

const selectView = (view: AppointmentView) => {
	filter.value.view = view;
};

defineExpose({
	clearFilters,
	filter,
});
</script>
