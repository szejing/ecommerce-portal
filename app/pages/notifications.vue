<template>
	<ZPagePanel id="notifications" :title="t('notifications.title')">
		<div class="space-y-6">
			<div class="notifications-toolbar">
				<div>
					<p class="notifications-kicker">{{ t('notifications.actionCenter') }}</p>
					<h1>{{ t('notifications.allTitle') }}</h1>
				</div>
				<UButton color="neutral" variant="soft" :icon="ICONS.REFRESH" :loading="loading" class="min-h-11 self-start" @click="loadNotifications()">
					{{ t('common.refresh') }}
				</UButton>
			</div>

			<ZListingActions
				:summary="loading ? t('common.loading') : !allListError ? t('pages.showingToOf', { ...resultRange, total: all_total_count }) : undefined"
				:page-size="all_filter.page_size"
				:page-size-options="pageSizeOptions"
				:loading="loading"
				@update:page-size="setPageSize"
			/>
			<ZListingError v-if="allListError" :message="allListError" @retry="loadNotifications(all_filter.current_page)" />

			<template v-else-if="loading">
				<div class="space-y-2" role="status">
					<span class="sr-only">{{ t('common.loading') }}</span>
					<USkeleton v-for="i in 5" :key="i" class="h-16 w-full" />
				</div>
			</template>

			<template v-else-if="!initialize">
				<ZNotificationEmptyState v-if="dateGroups.length === 0" />

				<div v-else class="notifications-inbox">
					<section v-for="group in dateGroups" :key="group.key" class="notifications-date-group">
						<div class="notifications-date-header">
							<h2>{{ group.label }}</h2>
						</div>

						<ul class="divide-y divide-default border-y border-default lg:hidden">
							<li v-for="row in group.items" :key="row.key">
								<button
									type="button"
									class="flex min-h-16 w-full items-start gap-2 px-1 py-3 text-start focus-visible:outline-2 focus-visible:outline-primary"
									:class="row.isRead ? 'text-muted' : 'bg-primary/10'"
									@click="openDisplayRow(row)"
								>
									<span
										:class="[
											'mt-1.5 size-2 shrink-0 rounded-full',
											row.isRead ? 'bg-accented' : `notifications-row__dot--${row.severity}`,
										]"
										aria-hidden="true"
									/>
									<span class="min-w-0 flex-1 wrap-anywhere">
										<span v-if="row.ref_no !== '-'" class="block text-sm font-semibold text-highlighted"># {{ row.ref_no }}</span>
										<span class="block text-sm">{{ row.descriptionPrefix ?? row.description }}</span>
									<span v-if="!row.isRead" class="sr-only">{{ t('notifications.unread') }}</span>
										<span class="mt-1 flex flex-wrap items-center gap-1">
											<UBadge v-if="row.statusBadge" :color="row.statusBadge.color" variant="subtle" size="sm">
												{{ row.statusBadge.label }}
											</UBadge>
											<UBadge v-if="row.referenceBadge" :color="row.referenceBadge.color" variant="subtle" size="sm">
												{{ row.referenceBadge.label }}
											</UBadge>
										</span>
										<span class="mt-1 block text-xs text-muted">{{ row.lastUpdated }}</span>
									</span>
								</button>
							</li>
						</ul>

						<UCard class="notifications-table hidden lg:block" :ui="{ body: 'p-0 sm:p-0' }">
							<UTable
								:data="group.items"
								:columns="notificationColumns"
								:meta="notificationTableMeta"
								:get-row-id="(row) => row.key"
								@select="selectNotificationRow"
							>
								<template #ref_no-cell="{ row }">
									<span class="notifications-row__order">{{ row.original.ref_no === '-' ? '-' : `# ${row.original.ref_no}` }}</span>
								</template>

								<template #description-cell="{ row }">
									<span class="notifications-row__description">
										<span
											:class="[
												'notifications-row__dot',
												{ 'notifications-row__dot--read': row.original.isRead },
												`notifications-row__dot--${row.original.severity}`,
											]"
										/>
										<span class="notifications-row__text">{{ row.original.descriptionPrefix ?? row.original.description }}</span>
										<UBadge v-if="row.original.statusBadge" :color="row.original.statusBadge.color" variant="subtle" size="sm" class="notifications-row__badge">
											{{ row.original.statusBadge.label }}
										</UBadge>
										<UBadge
											v-if="row.original.referenceBadge"
											:color="row.original.referenceBadge.color"
											variant="subtle"
											size="sm"
											class="notifications-row__badge"
										>
											{{ row.original.referenceBadge.label }}
										</UBadge>
									</span>
								</template>

								<template #lastUpdated-cell="{ row }">
									<span class="notifications-row__time">{{ row.original.lastUpdated }}</span>
								</template>
							</UTable>
						</UCard>
					</section>

				</div>
				<ZPagination
					v-if="all_total_count || all_filter.current_page > 1"
					:page="all_filter.current_page"
					:items-per-page="all_filter.page_size"
					:total="all_total_count"
					:disabled="loading"
					@update:page="loadNotifications"
				/>
			</template>
		</div>
	</ZPagePanel>
</template>

<script setup lang="ts">
import type { Row, TableMeta } from '@tanstack/vue-table';
import type { TableRow } from '@nuxt/ui';
import { format, isToday, isYesterday, parseISO } from 'date-fns';
import { NotificationType } from 'yeppi-common';
import { listingRange } from '~/utils/listing-range';
import { ICONS } from '~/utils/icons';
import { getNotificationDisplayDescription, getNotificationDisplayReferenceId, toNotificationPlainText } from '~/utils/notification-display';
import { getOrderStatusColor, getPaymentStatusColor } from '~/utils/options';
import { getNotificationColumns } from '~/utils/table-columns';
import type { NotificationBadgeColor, NotificationDisplayRow, NotificationEntry, NotificationItem } from '~/utils/types/notification';

const { t } = useI18n();
const notificationStore = useNotificationStore();
const { openInAppNotification, rowSelectLocked } = useInAppNotificationModal();
const { formatDateTime } = useNotificationItemDisplay();
const { loading, all_filter, all_total_count, allListError } = storeToRefs(notificationStore);

const initialize = ref(true);
const resultRange = computed(() => listingRange(all_filter.value.current_page, all_filter.value.page_size, all_total_count.value));
const pageSizeOptions = [20, 30, 50];

const notificationColumns = computed(() => getNotificationColumns(t));

const notificationTableMeta = computed<TableMeta<NotificationDisplayRow>>(() => ({
	class: {
		tr: (row: Row<NotificationDisplayRow>) =>
			row.original.isRead ? 'notifications-row notifications-row--read cursor-pointer' : 'notifications-row cursor-pointer',
	},
}));

const loadNotifications = (page = 1) => notificationStore.getNotifications({ includeRead: true, page });

function setPageSize(size: number) {
	all_filter.value.page_size = size;
	void loadNotifications();
}

const flatNotifications = computed<NotificationEntry[]>(() =>
	notificationStore.all_notifications
		.flatMap((notification) =>
			notification.items.map((item) => ({
				type: notification.type,
				severity: notification.severity,
				item,
			})),
		)
		.sort((a, b) => getItemTime(b.item) - getItemTime(a.item)),
);

const dateGroups = computed(() => {
	const groups = new Map<string, NotificationDisplayRow[]>();

	for (const entry of flatNotifications.value) {
		const date = getItemDate(entry.item);
		const key = format(date, 'yyyy-MM-dd');
		const row = createDisplayRow(entry);
		groups.set(key, [...(groups.get(key) ?? []), row]);
	}

	return Array.from(groups.entries()).map(([key, items]) => ({
		key,
		label: formatDateGroupLabel(key),
		items,
	}));
});

const openNotification = async (type: NotificationType, item: NotificationItem) => {
	const updated = item.read_at ? item : await notificationStore.openNotificationItem(type, item);

	if (!updated) {
		return;
	}

	await navigateTo(updated.action?.url ?? item.action?.url ?? '/notifications');
};

const openDisplayRow = (row: NotificationDisplayRow) => {
	if (rowSelectLocked.value) {
		return;
	}

	if (row.type === NotificationType.PLATFORM_ANNOUNCEMENT) {
		void openInAppNotification(row.item);
		return;
	}

	void openNotification(row.type, row.item);
};

const selectNotificationRow = (_event: Event, row: TableRow<NotificationDisplayRow>) => {
	openDisplayRow(row.original);
};

const getItemTime = (item: NotificationItem) => new Date(item.updated_at ?? item.created_at ?? item.scheduled_at ?? 0).getTime();

const getItemDate = (item: NotificationItem) => new Date(item.updated_at ?? item.created_at ?? item.scheduled_at ?? Date.now());

const createDisplayRow = (entry: NotificationEntry): NotificationDisplayRow => {
	const description = toNotificationPlainText(getNotificationDisplayDescription(entry.item));
	const statusChange = parseStatusChange(description);
	const normalizedDescription = normalizeDescription(description);

	return {
		...entry,
		key: entry.item.id,
		ref_no: getNotificationDisplayReferenceId(entry.item),
		dateTime: formatDateTime(entry.item.created_at ?? entry.item.updated_at ?? entry.item.scheduled_at),
		description: normalizedDescription,
		lastUpdated: formatDateTime(entry.item.updated_at ?? entry.item.created_at ?? entry.item.scheduled_at),
		descriptionPrefix: statusChange ? t('notifications.orderStatusChangedTo') : undefined,
		statusBadge: statusChange,
		referenceBadge: isAppointmentCreated(description, entry.item) ? createReferenceBadge(entry.item.ref_no) : undefined,
		isRead: !!entry.item.read_at,
	};
};

const parseStatusChange = (description: string) => {
	const match = description.match(/(?:changed from|Status:)\s+[\w-]+\s+(?:to|->)\s+([\w-]+)/i);
	const status = match?.[1]?.replace(/\.$/, '');

	if (!status) {
		return undefined;
	}

	return {
		label: formatStatusLabel(status),
		color: getOrderStatusColor(status) ?? getPaymentStatusColor(status) ?? 'neutral',
	};
};

const normalizeDescription = (description: string) => {
	const trimmed = description.trim();

	if (/appointment created/i.test(trimmed)) {
		return t('notifications.appointmentCreated');
	}

	if (/new order waiting for admin review/i.test(trimmed)) {
		return t('notifications.newOrderWaitingAdminReview');
	}

	return trimmed.replace(/\.$/, '');
};

const isAppointmentCreated = (description: string, item: NotificationItem) => /appointment created/i.test(description) && !!item.ref_no;

const createReferenceBadge = (refNo?: string) =>
	refNo
		? {
				label: refNo,
				color: 'neutral' as NotificationBadgeColor,
			}
		: undefined;

const formatStatusLabel = (status: string) => {
	const statusLabelKeys: Record<string, string> = {
		completed: 'options.completed',
		paid: 'options.paid',
		pending_payment: 'options.pendingPayment',
		pending: 'options.pending',
		processing: 'options.processing',
		cancelled: 'options.cancelled',
		refunded: 'options.refunded',
		requires_action: 'options.requiresAction',
	};
	const labelKey = statusLabelKeys[status];

	return labelKey ? t(labelKey) : status.replace(/_/g, ' ');
};

const formatDateGroupLabel = (key: string) => {
	const date = parseISO(`${key}T00:00:00`);

	if (isToday(date)) {
		return t('notifications.today');
	}

	if (isYesterday(date)) {
		return t('notifications.yesterday');
	}

	return format(date, 'dd MMM yyyy');
};

useHead({ title: () => t('notifications.allTitle') });

onMounted(async () => {

	initialize.value = true;
	try {
		await loadNotifications();
	} finally {
		initialize.value = false;
	}
});
</script>

<style scoped>
.notifications-toolbar {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 1rem;
}

.notifications-kicker {
	font-size: 0.75rem;
	text-transform: uppercase;
	letter-spacing: 0.08em;
	color: var(--ui-text-muted);
}

.notifications-toolbar h1 {
	font-size: 1.35rem;
	font-weight: 750;
	color: var(--ui-text-highlighted);
}

.notifications-inbox {
	display: flex;
	flex-direction: column;
	gap: 1.5rem;
}

.notifications-date-group {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
}

.notifications-date-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 0 0.25rem 0.25rem;
	color: var(--ui-text-muted);
}

.notifications-date-header h2 {
	font-size: 0.82rem;
	font-weight: 700;
	color: var(--ui-text);
}

.notifications-date-header span {
	font-size: 0.75rem;
}

.notifications-table {
	width: 100%;
	overflow: hidden;
}

.notifications-table :deep(.notifications-row:not(.notifications-row--read)) {
	background: color-mix(in srgb, var(--ui-primary) 8%, var(--ui-bg));
}

.notifications-table :deep(.notifications-row:not(.notifications-row--read):hover) {
	background: color-mix(in srgb, var(--ui-primary) 14%, var(--ui-bg));
}

.notifications-table :deep(.notifications-row--read) {
	color: var(--ui-text-muted);
	background: var(--ui-bg);
}

.notifications-table :deep(.notifications-row--read:hover) {
	background: var(--ui-bg-muted);
}

.notifications-row__order {
	min-width: 0;
	overflow: hidden;
	font-size: 0.86rem;
	font-weight: 700;
	color: var(--ui-text-highlighted);
	text-overflow: ellipsis;
}

.notifications-row__time {
	font-size: 0.8rem;
	color: var(--ui-text-muted);
}

.notifications-row__description {
	display: flex;
	min-width: 0;
	align-items: center;
	gap: 0.5rem;
	font-size: 0.86rem;
	color: var(--ui-text);
}

.notifications-row__text {
	min-width: 0;
	overflow: hidden;
	display: -webkit-box;
	-webkit-box-orient: vertical;
	-webkit-line-clamp: 2;
}

.notifications-row__dot {
	width: 0.55rem;
	height: 0.55rem;
	flex: 0 0 0.55rem;
	border-radius: 9999px;
}

.notifications-row__dot--read {
	background: var(--ui-border-accented);
}

.notifications-row__dot--info {
	background: var(--color-info-500, #0ea5e9);
}

.notifications-row__dot--warning {
	background: var(--color-warning-500, #f59e0b);
}

.notifications-row__dot--critical {
	background: var(--color-error-500, #ef4444);
}

.notifications-row__badge {
	text-transform: capitalize;
}

.notifications-row__icon {
	width: 1rem;
	height: 1rem;
	margin-left: auto;
	color: var(--ui-text-muted);
}

.notifications-table :deep(.notifications-row--read .notifications-row__order),
.notifications-table :deep(.notifications-row--read .notifications-row__description),
.notifications-table :deep(.notifications-row--read .notifications-row__time),
.notifications-table :deep(.notifications-row--read .notifications-row__icon) {
	color: var(--ui-text-muted);
}

@media (max-width: 640px) {
	.notifications-toolbar {
		align-items: stretch;
		flex-direction: column;
	}

	.notifications-row__description {
		align-items: flex-start;
	}

	.notifications-row__dot {
		margin-top: 0.35rem;
	}
}
</style>
