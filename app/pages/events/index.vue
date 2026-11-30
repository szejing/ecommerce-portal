<script setup lang="ts">
import { EventStatus } from 'yeppi-common';
import { FormEventExportModal } from '#components';
import type { TableColumn } from '@nuxt/ui';
import { ICONS } from '~/utils/icons';
import { options_page_size } from '~/utils/options';
import { listingRange } from '~/utils/listing-range';
import { columnOptionsFromLabelMap } from '~/utils/table-columns/visibility';

const { t, locale } = useI18n();
const overlay = useOverlay();
function openExport() {
	overlay.create(FormEventExportModal).open();
}
useHead({ title: () => t('eventManagement.title') });

type EventRow = { id: string; name: string; venue: string; starts_at: string; timezone: string; status: EventStatus };

const searchText = ref('');

const selectedStatus = ref<EventStatus | 'all'>('all');

const listingQuery = ref<{ skip: number; take: number; search?: string; status?: EventStatus }>({ skip: 0, take: 15 });

const page = computed({
	get: () => Math.floor(listingQuery.value.skip / listingQuery.value.take) + 1,
	set: (value: number) => {
		listingQuery.value = { ...listingQuery.value, skip: (value - 1) * listingQuery.value.take };
	},
});

const pageSize = computed({
	get: () => listingQuery.value.take,
	set: (value: number) => {
		listingQuery.value = { ...listingQuery.value, take: value, skip: 0 };
	},
});

const statusOptions = computed(() => [
	{ label: t('components.filter.allStatus'), value: 'all' },
	...Object.values(EventStatus).map((value) => ({ label: t(`eventManagement.status.${value}`), value })),
]);

const { data, status, error, refresh } = await useFetch<{ events: EventRow[]; total: number }>('/merchant/events', {
	query: listingQuery,
});

function applyFilters() {
	const search = searchText.value.trim() || undefined;
	const nextStatus = selectedStatus.value === 'all' ? undefined : selectedStatus.value;
	if (search === listingQuery.value.search && nextStatus === listingQuery.value.status) return;
	listingQuery.value = { ...listingQuery.value, search, status: nextStatus, skip: 0 };
}

watchDebounced([searchText, selectedStatus], applyFilters, { debounce: 300 });

function clearFilters() {
	searchText.value = '';
	selectedStatus.value = 'all';
	applyFilters();
}
const mobileFiltersOpen = ref(false);
const draftStatus = ref<EventStatus | 'all'>('all');
const draftPageSize = ref(15);

watch(mobileFiltersOpen, (open) => {
	if (!open) return;
	draftStatus.value = selectedStatus.value;
	draftPageSize.value = pageSize.value;
});

function applyMobileFilters() {
	selectedStatus.value = draftStatus.value;
	listingQuery.value = {
		skip: 0,
		take: draftPageSize.value,
		search: searchText.value.trim() || undefined,
		status: draftStatus.value === 'all' ? undefined : draftStatus.value,
	};
	mobileFiltersOpen.value = false;
}
const hasActiveFilters = computed(() => Boolean(listingQuery.value.search || listingQuery.value.status));
const badgeColor = { draft: 'neutral', published: 'success', cancelled: 'error' } as const;
const time = (row: EventRow) =>
	new Intl.DateTimeFormat(locale.value, {
		dateStyle: 'medium',
		timeStyle: 'short',
		timeZone: row.timezone,
	}).format(new Date(row.starts_at));
const columns = computed<TableColumn<EventRow>[]>(() => [
	{ accessorKey: 'name', header: t('eventManagement.name') },
	{ accessorKey: 'starts_at', header: t('eventManagement.starts') },
	{ accessorKey: 'venue', header: t('eventManagement.venue') },
	{ accessorKey: 'status', header: t('table.status') },
]);
const columnOptions = computed(() =>
	columnOptionsFromLabelMap(t, {
		name: 'eventManagement.name',
		starts_at: 'eventManagement.starts',
		venue: 'eventManagement.venue',
		status: 'table.status',
	}),
);
const { selectedColumnKeys, visibleColumns } = useTableColumnVisibility(columns, columnOptions);
const pageRange = computed(() => listingRange(page.value, pageSize.value, data.value?.total ?? 0));
</script>

<template>
	<ZPagePanel id="events" :title="t('eventManagement.title')" :description="t('eventManagement.manage')" inline-mobile-actions desktop-toolbar>
		<template #navbar-right>
			<ZCreateButton to="/events/create" :label="t('eventManagement.new')" icon="i-lucide-calendar-plus" class="hidden lg:flex" />
			<UButton to="/events/create" icon="i-lucide-plus" class="min-h-11 lg:hidden">{{ t('eventManagement.new') }}</UButton>
		</template>
		<template #toolbar>
			<div class="hidden flex-col gap-3 lg:flex">
				<div class="flex flex-col gap-3 xl:flex-row xl:items-end">
					<div class="min-w-0 flex-1">
						<label class="sr-only" for="events-listing-search">{{ t('eventManagement.searchPlaceholder') }}</label>
						<UInput
							id="events-listing-search"
							v-model="searchText"
							:placeholder="t('eventManagement.searchPlaceholder')"
							:icon="ICONS.SEARCH_ROUNDED"
							:maxlength="200"
							class="w-full"
							@keydown.enter="applyFilters"
						/>
					</div>
					<div class="flex flex-wrap items-end gap-2 xl:shrink-0 xl:justify-end">
						<div class="flex w-44 flex-col gap-1.5">
							<label class="text-xs font-medium text-muted" for="events-listing-status">{{ t('components.filter.status') }}</label>
							<USelect id="events-listing-status" v-model="selectedStatus" :items="statusOptions" class="w-full" />
						</div>
						<UButton variant="outline" color="neutral" :icon="ICONS.FILTER" @click="applyFilters">{{ t('components.filter.filterAction') }}</UButton>
						<UButton variant="outline" color="neutral" icon="i-heroicons-x-mark" @click="clearFilters">{{ t('components.filter.clear') }}</UButton>
					</div>
				</div>
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p class="text-sm text-muted">{{ t('pages.showingToOf', { ...pageRange, total: data?.total ?? 0 }) }}</p>
					<ZTableToolbar
						v-model="pageSize"
						v-model:selected-column-keys="selectedColumnKeys"
						:page-size-options="options_page_size"
						:column-options="columnOptions"
						desktop-columns
						@export="openExport"
					/>
				</div>
			</div>
		</template>
		<div class="space-y-2 lg:hidden">
			<UButton color="neutral" variant="outline" :icon="ICONS.EXCEL" class="min-h-11" @click="openExport">
				{{ t('eventManagement.export.action') }}
			</UButton>
			<div class="flex items-center gap-2">
				<UInput
					id="events-mobile-search"
					v-model="searchText"
					type="search"
					:aria-label="t('eventManagement.searchPlaceholder')"
					:placeholder="t('eventManagement.searchPlaceholder')"
					:icon="ICONS.SEARCH_ROUNDED"
					:maxlength="200"
					class="min-w-0 flex-1"
					:ui="{ base: 'min-h-11 text-base' }"
					@keydown.enter="applyFilters"
				/>
				<UDrawer v-model:open="mobileFiltersOpen" :title="t('portalMobile.filters')" :close="{ class: 'min-h-11 min-w-11 justify-center' }">
					<UButton color="neutral" variant="outline" :icon="ICONS.FILTER" class="min-h-11 shrink-0" :label="t('portalMobile.filters')">
						{{ t('portalMobile.filters') }}
						<UBadge v-if="listingQuery.status" size="sm" variant="soft">1</UBadge>
					</UButton>
					<template #body>
						<div class="space-y-4">
							<UFormField :label="t('components.filter.status')" name="mobile-event-status">
								<USelect id="events-mobile-status" v-model="draftStatus" :items="statusOptions" class="w-full" :ui="{ base: 'min-h-11 text-base' }" />
							</UFormField>
							<UFormField :label="t('catalogMobile.rowsPerPage')" name="mobile-event-page-size">
								<USelect id="events-mobile-page-size" v-model="draftPageSize" :items="options_page_size" class="w-full" :ui="{ base: 'min-h-11 text-base' }" />
							</UFormField>
						</div>
					</template>
					<template #footer>
						<div class="grid grid-cols-2 gap-2 pb-[env(safe-area-inset-bottom)]">
							<UButton
								color="neutral"
								variant="outline"
								class="min-h-11 justify-center"
								@click="
									draftStatus = 'all';
									draftPageSize = 15;
								"
							>
								{{ t('components.filter.clear') }}
							</UButton>
							<UButton class="min-h-11 justify-center" @click="applyMobileFilters">{{ t('common.apply') }}</UButton>
						</div>
					</template>
				</UDrawer>
			</div>
			<div class="flex min-h-11 items-center justify-between gap-2">
				<p role="status" class="text-sm text-muted">
					{{ status === 'pending' ? t('eventManagement.loading') : t('pages.showingToOf', { ...pageRange, total: data?.total ?? 0 }) }}
				</p>
				<UButton v-if="hasActiveFilters" color="neutral" variant="ghost" class="min-h-11 shrink-0" @click="clearFilters">
					{{ t('components.filter.clear') }}
				</UButton>
			</div>
		</div>
		<div class="space-y-3 lg:space-y-6">
			<UAlert v-if="error" color="error" :title="t('eventManagement.listFailed')">
				<template #actions>
					<UButton variant="soft" @click="refresh()">{{ t('eventManagement.retry') }}</UButton>
				</template>
			</UAlert>
			<div v-else-if="status === 'pending' && !data" class="space-y-3" aria-busy="true" :aria-label="t('eventManagement.loading')">
				<div class="divide-y divide-default overflow-hidden rounded-lg">
					<div v-for="row in 6" :key="row" class="grid grid-cols-2 items-center gap-4 p-4 lg:grid-cols-4">
						<USkeleton v-for="column in 4" :key="column" class="h-4 min-w-0" />
					</div>
				</div>
			</div>
			<template v-else>
				<section class="lg:hidden" :aria-busy="status === 'pending'" :aria-label="t('eventManagement.title')">
					<div v-if="status === 'pending'" class="space-y-3 py-3">
						<USkeleton v-for="index in 4" :key="index" class="h-24 w-full rounded-lg" />
					</div>
					<div v-else-if="!data?.events.length" class="flex flex-col items-center justify-center gap-3 py-12">
						<UIcon :name="ICONS.CALENDAR" class="size-12 text-muted" />
						<p class="text-sm text-muted">{{ t(hasActiveFilters ? 'eventManagement.noMatches' : 'eventManagement.empty') }}</p>
						<p class="text-xs text-dimmed">{{ t(hasActiveFilters ? 'pages.tryAdjustingFilters' : 'eventManagement.emptyHelp') }}</p>
					</div>
					<ul v-else class="divide-y divide-default border-y border-default">
						<li v-for="row in data.events" :key="row.id">
							<ZRecordLink :to="`/events/${row.id}`">
								<span class="block text-sm font-semibold text-highlighted">{{ row.name }}</span>
								<span class="block text-sm text-muted">{{ time(row) }}</span>
								<span v-if="row.venue" class="block text-sm text-muted">{{ row.venue }}</span>
								<span class="mt-2 block">
									<UBadge :color="badgeColor[row.status]" variant="subtle" size="sm">{{ t(`eventManagement.status.${row.status}`) }}</UBadge>
								</span>
							</ZRecordLink>
						</li>
					</ul>
				</section>
				<UCard class="hidden lg:block" :ui="{ root: 'overflow-hidden', body: 'p-0 sm:p-0' }">
					<UTable
						:data="data?.events ?? []"
						:columns="visibleColumns"
						:loading="status === 'pending'"
						@select="(_event, row) => navigateTo(`/events/${row.original.id}`)"
					>
						<template #name-cell="{ row }">
							<NuxtLink
								:to="`/events/${row.original.id}`"
								class="font-medium text-highlighted whitespace-normal wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-primary"
								@click.stop
							>
								{{ row.original.name }}
							</NuxtLink>
						</template>
						<template #starts_at-cell="{ row }">{{ time(row.original) }}</template>
						<template #venue-cell="{ row }">
							<span class="whitespace-normal wrap-anywhere">{{ row.original.venue || '—' }}</span>
						</template>
						<template #status-cell="{ row }">
							<UBadge :color="badgeColor[row.original.status]" variant="subtle">{{ t(`eventManagement.status.${row.original.status}`) }}</UBadge>
						</template>
						<template #empty>
							<div class="flex flex-col items-center justify-center gap-3 py-12">
								<UIcon :name="ICONS.CALENDAR" class="size-12 text-muted" />
								<p class="text-sm text-muted">{{ t(hasActiveFilters ? 'eventManagement.noMatches' : 'eventManagement.empty') }}</p>
								<p class="text-xs text-dimmed">{{ t(hasActiveFilters ? 'pages.tryAdjustingFilters' : 'eventManagement.emptyHelp') }}</p>
							</div>
						</template>
					</UTable>
					<div
						v-if="data?.events.length || page > 1"
						class="flex flex-col gap-3 border-t border-default px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
					>
						<p class="text-sm text-muted">{{ t('pages.showingToOf', { ...pageRange, total: data?.total ?? 0 }) }}</p>
						<ZPagination
							v-model:page="page"
							:total="data?.total ?? 0"
							:items-per-page="pageSize"
							:disabled="status === 'pending'"
							show-edges
							:sibling-count="1"
							size="sm"
							color="neutral"
							variant="ghost"
							active-color="primary"
							active-variant="solid"
						/>
					</div>
				</UCard>
				<div v-if="data?.events.length || page > 1" class="section-pagination lg:hidden">
					<ZPagination v-model:page="page" :total="data?.total ?? 0" :items-per-page="pageSize" :disabled="status === 'pending'" />
				</div>
			</template>
		</div>
	</ZPagePanel>
</template>
