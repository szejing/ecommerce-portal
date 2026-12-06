<template>
	<UFormField :label="`${startLabel} – ${endLabel}`" :name="name" :required="required" :help="help" :ui="{ labelWrapper: 'sr-only', label: 'sr-only' }">
		<div class="@container w-full min-w-0">
			<UPopover v-model:open="popoverOpen" class="block w-full" :content="{ align: 'start', side: 'bottom', collisionPadding: 12 }" :modal="true">
				<UButton
					type="button"
					color="neutral"
					variant="outline"
					block
					trailing-icon="i-lucide-calendar"
					class="h-auto min-h-11 justify-between gap-3 px-3 py-2.5 text-left font-normal whitespace-normal"
					:disabled="disabled"
				>
					<span class="grid min-w-0 flex-1 grid-cols-1 gap-2 @min-[28rem]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @min-[28rem]:items-center @min-[28rem]:gap-3">
						<span class="min-w-0">
							<span class="block text-xs text-muted">
								{{ startLabel }}
								<span v-if="required" class="text-error" aria-hidden="true">*</span>
								<span v-if="required" class="sr-only">{{ t('common.required') }}</span>
							</span>
							<span class="block truncate text-sm font-medium" :class="start ? 'text-default' : 'text-dimmed'">{{ startParts?.date ?? t('common.notSet') }}</span>
							<span v-if="startParts" class="block text-xs tabular-nums text-muted">{{ startParts.time }}</span>
						</span>
						<UIcon name="i-lucide-arrow-right" class="hidden size-4 text-dimmed @min-[28rem]:block" aria-hidden="true" />
						<span class="min-w-0 border-t border-default pt-2 @min-[28rem]:border-t-0 @min-[28rem]:pt-0 @min-[28rem]:text-end">
							<span class="block text-xs text-muted">{{ endLabel }}</span>
							<span class="block truncate text-sm font-medium" :class="end ? 'text-default' : 'text-dimmed'">{{ endParts?.date ?? t('common.notSet') }}</span>
							<span v-if="endParts" class="block text-xs tabular-nums text-muted">{{ endParts.time }}</span>
						</span>
					</span>
				</UButton>
				<template #content>
					<div class="max-h-[min(36rem,calc(100dvh-1.5rem))] overflow-auto p-3 max-sm:w-[calc(100vw-1.5rem)]">
						<ZDateRangePicker :model-value="draft" @update:model-value="onDraft" />
						<div class="mt-3 grid grid-cols-1 gap-3 border-t border-default pt-3 min-[420px]:grid-cols-2">
							<UFormField :label="startLabel">
								<UInput v-model="startTime" type="time" step="60" class="w-full" />
							</UFormField>
							<UFormField :label="endLabel">
								<UInput v-model="endTime" type="time" step="60" class="w-full" />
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
		<input v-if="required" :value="start" required tabindex="-1" aria-hidden="true" class="sr-only" :disabled="disabled">
		<input v-if="required" :value="end" required tabindex="-1" aria-hidden="true" class="sr-only" :disabled="disabled">
	</UFormField>
</template>

<script setup lang="ts">
import type { DateRange } from '~/components/Z/DateRangePicker.vue';
import { readEventScheduleInput, writeEventScheduleInput } from '~/utils/event-form';

const start = defineModel<string>('start', { required: true });
const end = defineModel<string>('end', { required: true });

withDefaults(defineProps<{
	startLabel: string;
	endLabel: string;
	name?: string;
	help?: string;
	required?: boolean;
	clearable?: boolean;
	disabled?: boolean;
}>(), {
	required: false,
	clearable: false,
	disabled: false,
});

const { t, locale } = useI18n();
const popoverOpen = ref(false);
const draft = ref<DateRange | null>(null);
const startTime = ref('00:00');
const endTime = ref('00:00');

const hasValue = computed(() => Boolean(start.value || end.value));
const canApply = computed(() => Boolean(draft.value?.start && draft.value?.end));
const startParts = computed(() => scheduleParts(start.value));
const endParts = computed(() => scheduleParts(end.value));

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

function scheduleParts(value: string) {
	const parsed = readEventScheduleInput(value);
	if (!parsed) return null;
	return {
		date: new Intl.DateTimeFormat(locale.value, {
			day: 'numeric',
			month: 'short',
			year: 'numeric',
		}).format(new Date(parsed.year, parsed.month - 1, parsed.day)),
		time: parsed.time,
	};
}

function onDraft(value: DateRange | null) {
	draft.value = value;
}

function apply() {
	const range = draft.value;
	if (!range?.start || !range.end) return;
	start.value = writeEventScheduleInput({
		year: range.start.getFullYear(),
		month: range.start.getMonth() + 1,
		day: range.start.getDate(),
	}, startTime.value || '00:00');
	end.value = writeEventScheduleInput({
		year: range.end.getFullYear(),
		month: range.end.getMonth() + 1,
		day: range.end.getDate(),
	}, endTime.value || '00:00');
	popoverOpen.value = false;
}

function clearRange() {
	start.value = '';
	end.value = '';
	popoverOpen.value = false;
}
</script>
