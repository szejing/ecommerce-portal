<template>
	<UCard>
		<template #header>
			<h2 class="font-semibold text-highlighted">{{ t('staffRoles.timeOff') }}</h2>
		</template>
		<div class="space-y-4">
			<form class="space-y-3" @submit.prevent="add">
				<div class="grid gap-3 sm:grid-cols-2">
					<UFormField name="time-off-start" :label="t('staffRoles.timeOffStart')" required>
						<UInput v-model="start" type="datetime-local" required class="w-full" />
					</UFormField>
					<UFormField name="time-off-end" :label="t('staffRoles.timeOffEnd')" required>
						<UInput v-model="end" type="datetime-local" :min="start || undefined" required class="w-full" />
					</UFormField>
				</div>
				<p class="text-sm text-muted">{{ t('staffRoles.timeOffZone') }}</p>
				<UButton type="submit" :label="t('staffRoles.addTimeOff')" :loading="busy" />
			</form>
			<UAlert v-if="failure" color="error" variant="subtle" :title="failure" role="alert" />
			<USkeleton v-if="status === 'pending'" class="h-9 w-full" />
			<UAlert v-else-if="error" color="error" variant="subtle" :title="t('staffRoles.timeOffLoadFailed')">
				<template #actions>
					<UButton color="neutral" variant="ghost" :label="t('staffRoles.retry')" @click="refresh()" />
				</template>
			</UAlert>
			<ul v-else-if="entries.length" class="divide-y divide-default border-t border-default">
				<li v-for="entry in entries" :key="entry.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
					<p class="text-sm text-highlighted">{{ rangeLabel(entry) }}</p>
					<UButton
						color="error"
						variant="ghost"
						:label="t('common.delete')"
						:aria-label="t('staffRoles.removeTimeOffNamed', { range: rangeLabel(entry) })"
						:disabled="busy"
						@click="confirmRemove(entry)"
					/>
				</li>
			</ul>
			<p v-else class="text-sm text-muted">{{ t('staffRoles.noTimeOff') }}</p>
		</div>
	</UCard>
</template>

<script lang="ts" setup>
import { getErrorResponseMessage } from 'yeppi-common';
import { ZModalConfirmation } from '#components';
import type { StaffTimeOff } from '~/repository/modules/staff-role/models/response/staff-role.resp';

const { staffId } = defineProps<{ staffId: string }>();
const { t, locale } = useI18n();
const { $api } = useNuxtApp();
const overlay = useOverlay();
const start = ref('');
const end = ref('');
const busy = ref(false);
const failure = ref('');
const { data: entries, error, status, refresh } = await useLazyAsyncData(
	computed(() => `staff-time-off:${staffId}`),
	async () => (await $api.staffRole.timeOff(staffId)).time_off,
	{ server: false, default: () => [] },
);

function rangeLabel(entry: StaffTimeOff) {
	const format = new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' });
	return `${format.format(new Date(entry.start_date_time))} – ${format.format(new Date(entry.end_date_time))}`;
}

async function add() {
	if (busy.value) return;
	if (!start.value || !end.value || start.value >= end.value) {
		failure.value = t('staffRoles.timeOffRangeError');
		return;
	}
	busy.value = true;
	failure.value = '';
	try {
		await $api.staffRole.addTimeOff(staffId, {
			start_date_time: new Date(`${start.value}+08:00`).toISOString(),
			end_date_time: new Date(`${end.value}+08:00`).toISOString(),
		});
		start.value = '';
		end.value = '';
		await refresh();
	} catch (error) {
		failure.value = getErrorResponseMessage(error, t('staffRoles.timeOffSaveFailed'));
	} finally {
		busy.value = false;
	}
}

function confirmRemove(entry: StaffTimeOff) {
	const modal = overlay.create(ZModalConfirmation, {
		props: {
			message: t('staffRoles.confirmRemoveTimeOff', { range: rangeLabel(entry) }),
			action: 'delete',
			onCancel: () => modal.close(),
			onConfirm: async () => {
				if (busy.value) return;
				modal.close();
				busy.value = true;
				failure.value = '';
				try {
					await $api.staffRole.removeTimeOff(staffId, entry.id);
					await refresh();
				} catch (error) {
					failure.value = getErrorResponseMessage(error, t('staffRoles.timeOffSaveFailed'));
				} finally {
					busy.value = false;
				}
			},
		},
	});
	modal.open();
}
</script>
