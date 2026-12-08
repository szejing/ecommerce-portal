<template>
	<UFormField :label="fieldLabel" :name="name" :required="required" :help="help">
		<div class="w-full min-w-0">
			<UPopover v-model:open="popoverOpen" class="block w-full" :content="{ align: 'start', side: 'bottom', collisionPadding: 12 }" :modal="true">
				<UButton
					type="button"
					color="neutral"
					variant="outline"
					block
					:disabled="disabled"
					:aria-required="required || undefined"
					:aria-label="buttonLabel"
					class="min-w-0 items-center justify-start gap-2.5 overflow-hidden px-2.5 py-1.5 text-left font-normal max-lg:min-h-11"
					:ui="{ base: '!h-auto min-h-[38px] whitespace-nowrap' }"
				>
					<span class="flex min-w-0 flex-1 items-center gap-2.5">
						<UIcon name="i-lucide-calendar" class="block size-4 shrink-0 text-muted" aria-hidden="true" />
						<span v-if="startParts || endParts" class="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2.5">
							<span class="row-start-1 min-w-0 self-center truncate text-sm font-medium leading-5" :class="startParts ? 'text-default' : 'text-dimmed'">
								{{ startParts?.date ?? t('common.notSet') }}
							</span>
							<UIcon name="i-lucide-arrow-right" class="row-start-1 block size-3.5 shrink-0 self-center text-dimmed" aria-hidden="true" />
							<span class="row-start-1 min-w-0 self-center truncate text-end text-sm font-medium leading-5" :class="endParts ? 'text-default' : 'text-dimmed'">
								{{ endParts?.date ?? t('common.notSet') }}
							</span>
							<span v-if="startParts" class="col-start-1 row-start-2 text-xs tabular-nums leading-4 text-muted">{{ startParts.time }}</span>
							<span v-if="endParts" class="col-start-3 row-start-2 text-end text-xs tabular-nums leading-4 text-muted">{{ endParts.time }}</span>
						</span>
						<span v-else class="min-w-0 flex-1 truncate text-sm leading-5 text-dimmed">{{ t('eventManagement.selectDates') }}</span>
					</span>
				</UButton>
				<template #content>
					<div class="max-h-[min(36rem,calc(100dvh-1.5rem))] overflow-auto p-3 max-sm:w-[calc(100vw-1.5rem)]">
						<ZDateRangePicker :model-value="draft" @update:model-value="onDraft" />
						<div class="mt-3 grid grid-cols-1 gap-3 border-t border-default pt-3 min-[420px]:grid-cols-2">
							<UFormField :label="startLabel">
								<UInputTime
									:model-value="scheduleTime(startTime)"
									:range="false"
									class="w-full"
									:hour-cycle="12"
									icon="i-lucide-clock"
									@update:model-value="onStartTime"
								/>
							</UFormField>
							<UFormField :label="endLabel">
								<UInputTime
									:model-value="scheduleTime(endTime)"
									:range="false"
									class="w-full"
									:hour-cycle="12"
									icon="i-lucide-clock"
									@update:model-value="onEndTime"
								/>
							</UFormField>
						</div>
						<div class="mt-3 flex flex-col gap-2 border-t border-default pt-3 sm:flex-row sm:items-center sm:justify-end">
							<UButton
								v-if="clearable && hasValue"
								:label="t('components.filter.clear')"
								color="neutral"
								variant="ghost"
								class="sm:me-auto max-lg:min-h-11"
								@click="clearRange"
							/>
							<UButton :label="t('common.cancel')" color="neutral" variant="ghost" class="max-lg:min-h-11" @click="popoverOpen = false" />
							<UButton :label="t('common.apply')" class="max-lg:min-h-11" :disabled="!canApply" @click="apply" />
						</div>
					</div>
				</template>
			</UPopover>
		</div>
		<input v-if="required" :value="start" required tabindex="-1" aria-hidden="true" class="sr-only" :disabled="disabled" />
		<input v-if="required" :value="end" required tabindex="-1" aria-hidden="true" class="sr-only" :disabled="disabled" />
	</UFormField>
</template>

<script setup lang="ts">
import { Time } from '@internationalized/date';
import type { TimeValue } from 'reka-ui';
import type { DateRange } from '~/components/Z/DateRangePicker.vue';
import { readEventScheduleInput, writeEventScheduleInput } from '~/utils/event-form';

type ScheduleTimeValue = TimeValue | null | undefined;

function scheduleTime(value: string) {
	const [hour = '0', minute = '0'] = (value || '00:00').split(':');
	const parsedHour = Number(hour);
	const parsedMinute = Number(minute);
	return new Time(Number.isFinite(parsedHour) ? parsedHour : 0, Number.isFinite(parsedMinute) ? parsedMinute : 0);
}

function scheduleTimeText(value: ScheduleTimeValue) {
	if (!value) return '00:00';
	return `${String(value.hour).padStart(2, '0')}:${String(value.minute).padStart(2, '0')}`;
}

const start = defineModel<string>('start', { required: true });
const end = defineModel<string>('end', { required: true });

const props = withDefaults(
	defineProps<{
		startLabel: string;
		endLabel: string;
		label?: string;
		name?: string;
		help?: string;
		required?: boolean;
		clearable?: boolean;
		disabled?: boolean;
	}>(),
	{
		required: false,
		clearable: false,
		disabled: false,
	},
);

const { t, locale } = useI18n();
const popoverOpen = ref(false);
const draft = ref<DateRange | null>(null);
const startTime = ref('00:00');
const endTime = ref('00:00');

function onStartTime(value: ScheduleTimeValue) {
	startTime.value = scheduleTimeText(value);
}

function onEndTime(value: ScheduleTimeValue) {
	endTime.value = scheduleTimeText(value);
}

const hasValue = computed(() => Boolean(start.value || end.value));
const canApply = computed(() => Boolean(draft.value?.start && draft.value?.end));
const startParts = computed(() => scheduleParts(start.value));
const endParts = computed(() => scheduleParts(end.value));
const fieldLabel = computed(() => props.label || `${props.startLabel} – ${props.endLabel}`);
const buttonLabel = computed(() => {
	if (!startParts.value && !endParts.value) return `${fieldLabel.value}, ${t('eventManagement.selectDates')}`;
	const startText = startParts.value ? `${props.startLabel} ${startParts.value.date} ${startParts.value.time}` : `${props.startLabel} ${t('common.notSet')}`;
	const endText = endParts.value ? `${props.endLabel} ${endParts.value.date} ${endParts.value.time}` : `${props.endLabel} ${t('common.notSet')}`;
	return `${startText}, ${endText}`;
});

watch(popoverOpen, (open) => {
	if (!open) return;
	draft.value = {
		start: toPickerDate(start.value),
		end: toPickerDate(end.value),
	};
	startTime.value = readEventScheduleInput(start.value)?.time ?? '00:00';
	endTime.value = readEventScheduleInput(end.value)?.time ?? '00:00';
});

function toPickerDate(value: string) {
	const parsed = readEventScheduleInput(value);
	return parsed ? new Date(parsed.year, parsed.month - 1, parsed.day) : null;
}

function formatScheduleClock(time: string) {
	const [hour = '0', minute = '0'] = time.split(':');
	const parsedHour = Number(hour);
	const parsedMinute = Number(minute);
	return new Intl.DateTimeFormat(locale.value, {
		hour: 'numeric',
		minute: '2-digit',
		hour12: true,
	}).format(new Date(2000, 0, 1, Number.isFinite(parsedHour) ? parsedHour : 0, Number.isFinite(parsedMinute) ? parsedMinute : 0));
}

function scheduleParts(value: string) {
	const parsed = readEventScheduleInput(value);
	if (!parsed) return null;
	return {
		date: new Intl.DateTimeFormat(locale.value, {
			day: 'numeric',
			month: 'short',
			year: 'numeric',
		}).format(new Date(parsed.year, parsed.month - 1, parsed.day)),
		time: formatScheduleClock(parsed.time),
	};
}

function onDraft(value: DateRange | null) {
	draft.value = value;
}

function apply() {
	const range = draft.value;
	if (!range?.start || !range.end) return;
	start.value = writeEventScheduleInput(
		{
			year: range.start.getFullYear(),
			month: range.start.getMonth() + 1,
			day: range.start.getDate(),
		},
		startTime.value || '00:00',
	);
	end.value = writeEventScheduleInput(
		{
			year: range.end.getFullYear(),
			month: range.end.getMonth() + 1,
			day: range.end.getDate(),
		},
		endTime.value || '00:00',
	);
	popoverOpen.value = false;
}

function clearRange() {
	start.value = '';
	end.value = '';
	popoverOpen.value = false;
}
</script>
