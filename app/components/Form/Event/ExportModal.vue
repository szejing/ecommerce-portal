<script setup lang="ts">
import { EventStatus } from 'yeppi-common';
import { useEventExport, type EventExportOptions } from '~/composables/useEventExport';
import { ICONS } from '~/utils/icons';

const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const isMobile = useMediaQuery('(max-width: 639px)');
const { loading, message, exportCsv } = useEventExport();
const form = reactive({
	start_date: '',
	end_date: '',
	status: 'all' as EventStatus | 'all',
	sort: 'starts_desc' as EventExportOptions['sort'],
});
const invalidRange = computed(() => Boolean(form.start_date && form.end_date && form.start_date > form.end_date));
const statusItems = computed(() => [
	{ label: t('components.filter.allStatus'), value: 'all' },
	...Object.values(EventStatus).map(value => ({ label: t(`eventManagement.status.${value}`), value })),
]);
const sortItems = computed(() => [
	{ label: t('eventManagement.export.newest'), value: 'starts_desc' },
	{ label: t('eventManagement.export.oldest'), value: 'starts_asc' },
]);

async function submit() {
	if (invalidRange.value) return;
	const downloaded = await exportCsv({
		start_date: form.start_date || undefined,
		end_date: form.end_date || undefined,
		status: form.status === 'all' ? undefined : form.status,
		sort: form.sort,
	});
	if (downloaded) emit('close');
}
</script>

<template>
	<UModal
		:title="t('eventManagement.export.title')"
		:fullscreen="isMobile"
		:description="t('eventManagement.export.description')"
		:dismissible="!loading"
		:close="loading ? false : { class: 'min-h-11 min-w-11 justify-center' }"
		:ui="{ content: 'w-full sm:max-w-lg' }"
		@after:leave="emit('close')"
	>
		<template #body>
			<form id="event-export-form" class="space-y-5" @submit.prevent="submit">
				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<UFormField :label="t('eventManagement.export.from')" name="start_date">
						<UInput v-model="form.start_date" type="date" :max="form.end_date || undefined" :disabled="loading" class="w-full" :ui="{ base: 'min-h-11' }" />
					</UFormField>
					<UFormField :label="t('eventManagement.export.to')" name="end_date" :error="invalidRange ? t('eventManagement.export.invalidRange') : undefined">
						<UInput v-model="form.end_date" type="date" :min="form.start_date || undefined" :disabled="loading" class="w-full" :ui="{ base: 'min-h-11' }" />
					</UFormField>
				</div>
				<p class="text-sm text-muted">{{ t('eventManagement.export.dateHint') }}</p>
				<UFormField :label="t('components.filter.status')" name="status">
					<USelect v-model="form.status" :items="statusItems" :disabled="loading" class="w-full" :ui="{ base: 'min-h-11' }" />
				</UFormField>
				<UFormField :label="t('components.orderExport.sortBy')" name="sort">
					<USelect v-model="form.sort" :items="sortItems" :disabled="loading" class="w-full" :ui="{ base: 'min-h-11' }" />
				</UFormField>
				<UAlert v-if="message" :color="message === 'eventManagement.export.failed' ? 'error' : 'neutral'" :title="t(message)" role="status" />
			</form>
		</template>
		<template #footer>
			<div class="flex w-full justify-between gap-3">
				<UButton color="neutral" variant="outline" :disabled="loading" class="min-h-11" @click="emit('close')">{{ t('common.cancel') }}</UButton>
				<UButton type="submit" form="event-export-form" :icon="ICONS.EXCEL" :loading="loading" :disabled="invalidRange || loading" class="min-h-11">
					{{ t('eventManagement.export.action') }}
				</UButton>
			</div>
		</template>
	</UModal>
</template>
