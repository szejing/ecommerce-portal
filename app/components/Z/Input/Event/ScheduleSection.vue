<template>
	<UCard>
		<template #header><h2 class="font-semibold text-highlighted">{{ t('eventManagement.schedule') }}</h2></template>
		<div class="grid gap-4 sm:grid-cols-2">
			<UFormField :label="t('eventManagement.starts')" name="starts_at" required>
				<UInput v-model="state.starts_at" class="w-full" type="datetime-local" required :disabled="cancelled" />
			</UFormField>
			<UFormField :label="t('eventManagement.ends')" name="ends_at" required>
				<UInput v-model="state.ends_at" class="w-full" type="datetime-local" required :disabled="cancelled" />
			</UFormField>
			<UFormField :label="t('eventManagement.timezone')" name="timezone" :help="t('eventManagement.timezoneHelp')" class="sm:col-span-2">
				<UInput v-model="state.timezone" class="w-full" :disabled="cancelled" />
			</UFormField>
			<UFormField :label="t('eventManagement.salesOpen')" name="sales_start" :help="t('eventManagement.salesOpenDefault')">
				<UInput v-model="state.sales_start" class="w-full" type="datetime-local" :disabled="cancelled" />
			</UFormField>
			<UFormField :label="t('eventManagement.salesClose')" name="sales_end" :help="t('eventManagement.salesCloseDefault')">
				<UInput v-model="state.sales_end" class="w-full" type="datetime-local" :disabled="cancelled" />
			</UFormField>
			<UFormField :label="t('eventManagement.earlyStart')" name="early_bird_start">
				<UInput v-model="state.early_bird_start" class="w-full" type="datetime-local" :disabled="cancelled" />
			</UFormField>
			<UFormField :label="t('eventManagement.earlyEnd')" name="early_bird_end">
				<UInput v-model="state.early_bird_end" class="w-full" type="datetime-local" :disabled="cancelled" />
			</UFormField>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import type { EventScheduleField } from '~/utils/event-form';

export type EventScheduleSectionState = { timezone: string } & Record<EventScheduleField, string>;

const props = withDefaults(defineProps<{
	state: EventScheduleSectionState;
	cancelled?: boolean;
}>(), { cancelled: false });

const state = toRef(props, 'state');
const { t } = useI18n();
</script>
