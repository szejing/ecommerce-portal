<template>
	<UFormField :label="fieldLabel" :name="name" :required="required" :help="help">
		<template #default="{ error }">
			<UPopover v-model:open="popoverOpen" class="block w-full" :content="{ align: 'start', side: 'bottom', collisionPadding: 12 }" :modal="true">
				<UButton
					type="button"
					:color="error ? 'error' : 'neutral'"
					:aria-invalid="error ? true : undefined"
					:aria-description="typeof error === 'string' ? error : undefined"
					variant="outline"
					block
					:disabled="disabled"
					:aria-required="required || undefined"
					:aria-label="buttonLabel"
					class="min-w-0 items-center justify-start gap-2.5 overflow-hidden px-2.5 py-1.5 text-left font-normal max-lg:min-h-11"
					:ui="{ base: '!h-auto min-h-[38px] whitespace-nowrap hover:!bg-default active:!bg-default focus-visible:!ring-primary focus-visible:!outline-primary/25' }"
				>
					<span class="flex min-w-0 flex-1 items-center gap-2.5">
						<UIcon name="i-lucide-calendar" class="block size-4 shrink-0 text-muted" aria-hidden="true" />
						<span v-if="startDate || endDate" class="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2.5">
							<span class="row-start-1 min-w-0 self-center truncate text-sm font-medium leading-5" :class="startDate ? 'text-default' : 'text-dimmed'">
								{{ startDate ?? t('common.notSet') }}
							</span>
							<UIcon name="i-lucide-arrow-right" class="row-start-1 block size-3.5 shrink-0 self-center text-dimmed" aria-hidden="true" />
							<span class="row-start-1 min-w-0 self-center truncate text-end text-sm font-medium leading-5" :class="endDate ? 'text-default' : 'text-dimmed'">
								{{ endDate ?? t('common.notSet') }}
							</span>
						</span>
						<span v-else class="min-w-0 flex-1 truncate text-sm leading-5 text-dimmed">{{ t('eventManagement.selectDates') }}</span>
					</span>
				</UButton>
				<template #content>
					<div class="max-h-[min(36rem,calc(100dvh-1.5rem))] overflow-auto p-3 max-sm:w-[calc(100vw-1.5rem)]">
						<ZDateRangePicker :model-value="draft" @update:model-value="onDraft" />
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
		</template>
	</UFormField>
</template>

<script setup lang="ts">
import type { DateRange } from '~/components/Z/DateRangePicker.vue';
import { readEventScheduleInput, writeEventScheduleInput } from '~/utils/event-form';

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
const hasValue = computed(() => Boolean(start.value || end.value));
const canApply = computed(() => Boolean(draft.value?.start && draft.value?.end));
const startDate = computed(() => scheduleDate(start.value));
const endDate = computed(() => scheduleDate(end.value));
const fieldLabel = computed(() => props.label || `${props.startLabel} – ${props.endLabel}`);
const buttonLabel = computed(() => {
	if (!startDate.value && !endDate.value) return `${fieldLabel.value}, ${t('eventManagement.selectDates')}`;
	return `${props.startLabel} ${startDate.value ?? t('common.notSet')}, ${props.endLabel} ${endDate.value ?? t('common.notSet')}`;
});

watch(popoverOpen, (open) => {
	if (!open) return;
	draft.value = {
		start: toPickerDate(start.value),
		end: toPickerDate(end.value),
	};
});

function toPickerDate(value: string) {
	const parsed = readEventScheduleInput(value);
	return parsed ? new Date(parsed.year, parsed.month - 1, parsed.day) : null;
}

function scheduleDate(value: string) {
	const parsed = readEventScheduleInput(value);
	if (!parsed) return null;
	return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(parsed.year, parsed.month - 1, parsed.day));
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
		'00:00',
	);
	end.value = writeEventScheduleInput(
		{
			year: range.end.getFullYear(),
			month: range.end.getMonth() + 1,
			day: range.end.getDate(),
		},
		'23:59',
	);
	popoverOpen.value = false;
}

function clearRange() {
	start.value = '';
	end.value = '';
	popoverOpen.value = false;
}
</script>
