<template>
	<ZPagePanel id="settings-system-activity-logs" :title="t('nav.activityLogs')" back-to="/settings/system">
		<template #toolbar>
			<ZSectionFilterActivityLogs />
		</template>

		<div class="flex min-w-0 flex-col gap-3 lg:gap-6">
			<div class="flex flex-col sm:flex-row sm:items-center justify-end sm:justify-between gap-4">
				<p v-if="!initialize && !loading" class="hidden text-sm text-muted lg:block">
					{{ t('pages.showingActivityLogs', { total: total_activity_logs }) }}
				</p>
				<ZTableToolbar
					v-model:selected-column-keys="selectedColumnKeys"
					desktop-columns
					:model-value="filters.page_size"
					:page-size-options="options_page_size"
					:loading="loading"
					:page="filters.current_page"
					:total="listFailure ? undefined : total_activity_logs"
					:export-enabled="false"
					:column-options="columnOptions"
					@update:model-value="activityLogStore.setPageSize"
				/>
			</div>

			<ZListingError v-if="listFailure" :message="listFailure.message" @retry="activityLogStore.refreshListing" />
			<template v-else>
				<template v-if="initialize || loading">
					<div class="hidden lg:block rounded-lg overflow-hidden divide-y divide-neutral-200 dark:divide-neutral-700">
						<div class="grid grid-cols-4 gap-4 p-4">
							<USkeleton v-for="i in 4" :key="i" class="h-4 flex-1 min-w-0" />
						</div>
						<div v-for="i in 5" :key="i" class="grid grid-cols-4 gap-4 p-4 items-center">
							<USkeleton v-for="j in 4" :key="j" class="h-4 flex-1 min-w-0" />
						</div>
					</div>
				</template>

				<UCard v-else class="hidden lg:block" :ui="{ body: 'p-0 sm:p-0' }">
					<UTable
						:data="activity_logs"
						:columns="visibleColumns"
						:loading="loading"
						:ui="{ tr: 'cursor-pointer' }"
						@select="selectActivityLog"
					>
						<template #empty>
							<div class="flex flex-col items-center justify-center py-12 gap-3">
								<UIcon :name="ICONS.LIST" class="w-12 h-12 text-gray-400" />
								<p class="text-sm text-gray-600 dark:text-gray-400">{{ t('pages.noActivityLogsFound') }}</p>
								<p class="text-xs text-gray-500 dark:text-gray-500">{{ t('pages.tryAdjustingFilters') }}</p>
							</div>
						</template>
					</UTable>
				</UCard>

				<ZMobileRecordList
					v-slot="{ item }"
					:items="activity_logs"
					item-key="id"
					:label="t('nav.activityLogs')"
					:filtered="Boolean(filters.query || filters.action || filters.actor_type || filters.source || filters.visibility)"
					:empty-title="t('pages.noActivityLogsFound')"
					:loading="initialize || loading"
				>
					<ZRecordLink @click="openActivityLogDetail(item)">
						<span class="block text-sm text-highlighted">
							<template v-for="(segment, index) in parseActivityLogRichText(item.internal_desc ?? item.desc ?? item.action)" :key="index">
								<UBadge v-if="segment.type === 'badge'" :color="segment.color" variant="subtle" size="sm">{{ segment.text }}</UBadge>
								<strong v-else-if="segment.type === 'bold'">{{ segment.text }}</strong>
								<em v-else-if="segment.type === 'identifier'">{{ segment.text }}</em>
								<template v-else>{{ segment.text }}</template>
							</template>
						</span>
						<span v-if="item.created_at" class="block text-xs text-muted">{{ format(new Date(item.created_at), 'dd/MM/yyyy HH:mm') }}</span>
					</ZRecordLink>
				</ZMobileRecordList>

				<div
					v-if="!initialize && (activity_logs.length > 0 || filters.current_page > 1)"
					class="flex items-center justify-between border-t border-gray-200 dark:border-gray-700 px-4 py-3"
				>
					<div class="flex min-w-0 flex-1 flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
						<div class="hidden text-sm text-gray-700 lg:block dark:text-gray-300">
							{{
								t('pages.showingToOf', {
									from: (filters.current_page - 1) * filters.page_size + 1,
									to: Math.min(filters.current_page * filters.page_size, total_activity_logs),
									total: total_activity_logs,
								})
							}}
						</div>
						<ZPagination
							:page="filters.current_page"
							:total="total_activity_logs"
							:items-per-page="filters.page_size"
							size="sm"
							:disabled="loading"
							@update:page="activityLogStore.setPage"
						/>
					</div>
				</div>
			</template>
		</div>
	</ZPagePanel>
</template>

<script lang="ts" setup>
import { format } from 'date-fns';
import { parseActivityLogRichText } from '~/utils/activity-log-rich-text';
import type { TableRow } from '@nuxt/ui';
import { ZModalActivityLogDetail } from '#components';
import { options_page_size } from '~/utils/options';
import { ACTIVITY_LOG_COLUMN_LABELS, getActivityLogColumns } from '~/utils/table-columns';
import { columnOptionsFromLabelMap } from '~/utils/table-columns/visibility';
import { ICONS } from '~/utils/icons';
import type { ActivityLog } from '~/utils/types/activity-log';

const { t } = useI18n();
const overlay = useOverlay();
const activityLogStore = useActivityLogStore();
const { activity_logs, total_activity_logs, filters, loading, listFailure } = storeToRefs(activityLogStore);

const openActivityLogDetail = (activityLog: ActivityLog) => {
	const detailModal = overlay.create(ZModalActivityLogDetail, {
		props: {
			activityLog: JSON.parse(JSON.stringify(activityLog)),
		},
	});

	detailModal.open();
};

const activityLogColumns = computed(() =>
	getActivityLogColumns(t, {
		onView: openActivityLogDetail,
	}),
);
const columnOptions = computed(() => columnOptionsFromLabelMap(t, ACTIVITY_LOG_COLUMN_LABELS));
const { selectedColumnKeys, visibleColumns } = useTableColumnVisibility(activityLogColumns, columnOptions);
const initialize = ref(true);

useHead({ title: () => t('pages.activityLogsTitle') });


const selectActivityLog = (_event: Event, row: TableRow<ActivityLog>) => {
	const activityLog = row.original;
	if (!activityLog) return;
	openActivityLogDetail(activityLog);
};

onMounted(async () => {
	initialize.value = true;
	try {
		await activityLogStore.refreshListing();
	} finally {
		initialize.value = false;
	}
});
</script>
