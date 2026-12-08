<template>
	<UCard>
		<template #header>
			<div class="flex items-start gap-3">
				<span class="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
					<UIcon name="i-lucide-calendar-clock" class="size-5" aria-hidden="true" />
				</span>
				<div class="min-w-0">
					<h2 class="font-semibold text-highlighted">{{ t('eventManagement.schedule') }}</h2>
					<p class="mt-1 text-sm text-muted">{{ t('eventManagement.scheduleHelp') }}</p>
				</div>
			</div>
		</template>
		<div class="grid gap-6">
			<section class="grid gap-4" :aria-labelledby="eventWindowId">
				<h3 :id="eventWindowId" class="text-sm font-semibold text-highlighted">{{ t('eventManagement.eventWindow') }}</h3>
				<div class="grid items-start gap-4 lg:grid-cols-2">
					<ZInputEventScheduleRangeField
						v-model:start="state.starts_at"
						v-model:end="state.ends_at"
						name="starts_at"
						:start-label="t('eventManagement.starts')"
						:end-label="t('eventManagement.ends')"
						required
						:disabled="cancelled"
					/>
					<UFormField :label="t('eventManagement.timezone')" name="timezone" :help="t('eventManagement.timezoneHelp')">
						<USelectMenu
							v-model="state.timezone"
							:items="timezoneItems"
							value-key="value"
							label-key="label"
							variant="formTrigger"
							:placeholder="t('eventManagement.timezone')"
							:search-input="{ placeholder: t('eventManagement.timezone') }"
							:disabled="cancelled"
							class="w-full"
						/>
					</UFormField>
				</div>
			</section>
			<section class="grid gap-4 border-t border-default pt-6" :aria-labelledby="salesWindowId">
				<h3 :id="salesWindowId" class="text-sm font-semibold text-highlighted">{{ t('eventManagement.salesWindow') }}</h3>
				<div class="grid items-start gap-4 lg:grid-cols-2">
					<ZInputEventScheduleRangeField
						v-model:start="state.sales_start"
						v-model:end="state.sales_end"
						name="sales_start"
						:start-label="t('eventManagement.salesOpen')"
						:end-label="t('eventManagement.salesClose')"
						:help="t('eventManagement.salesWindowHelp')"
						clearable
						:disabled="cancelled"
					/>
					<ZInputEventScheduleRangeField
						v-model:start="state.early_bird_start"
						v-model:end="state.early_bird_end"
						name="early_bird_start"
						:label="t('eventManagement.earlyBirdWindow')"
						:start-label="t('eventManagement.earlyStart')"
						:end-label="t('eventManagement.earlyEnd')"
						:help="t('eventManagement.earlyBirdHelp')"
						clearable
						:disabled="cancelled"
					/>
				</div>
			</section>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import type { EventScheduleField } from '~/utils/event-form';

export type EventScheduleSectionState = { timezone: string } & Record<EventScheduleField, string>;

const PREFERRED_TIMEZONES = [
	'Asia/Kuala_Lumpur',
	'Asia/Singapore',
	'Asia/Jakarta',
	'Asia/Bangkok',
	'Asia/Manila',
	'Asia/Hong_Kong',
	'Asia/Shanghai',
	'Asia/Taipei',
	'Asia/Tokyo',
	'Australia/Sydney',
	'Europe/London',
	'America/New_York',
	'UTC',
];

const props = withDefaults(
	defineProps<{
		state: EventScheduleSectionState;
		cancelled?: boolean;
	}>(),
	{ cancelled: false },
);

const state = toRef(props, 'state');
const { t } = useI18n();
const eventWindowId = useId();
const salesWindowId = useId();

const timezoneItems = computed(() => {
	const supported = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : PREFERRED_TIMEZONES;
	const zones = [...supported];
	if (state.value.timezone && !zones.includes(state.value.timezone)) zones.unshift(state.value.timezone);
	const preferred = PREFERRED_TIMEZONES.filter((zone) => zones.includes(zone));
	const rest = zones.filter((zone) => !preferred.includes(zone)).sort((left, right) => left.localeCompare(right));
	return [...preferred, ...rest].map((zone) => ({ label: timezoneLabel(zone), value: zone }));
});

function timezoneLabel(zone: string) {
	const place = zone.replaceAll('_', ' ').split('/').slice(1).join(' / ') || zone;
	try {
		const offset = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' })
			.formatToParts(new Date())
			.find((part) => part.type === 'timeZoneName')?.value;
		return offset ? `${place} · ${offset}` : place;
	} catch {
		return zone;
	}
}
</script>
