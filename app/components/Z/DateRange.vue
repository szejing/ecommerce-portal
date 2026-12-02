<template>
	<div class="flex flex-wrap items-center gap-2">
		<!-- Mobile: single USelect for presets + custom (hidden when hidePresets) -->
		<template v-if="isMobile && !hidePresets">
			<USelect
				:model-value="selectedPresetKey"
				:items="presetSelectItems"
				value-attribute="value"
				color="neutral"
				variant="outline"
				:disabled="disabled"
				class="min-h-11 min-w-0 flex-1"
				:aria-label="rangeLabel"
				:ui="{ trailingIcon: 'group-data-[state=open]:rotate-180 transition-transform' }"
				@update:model-value="onPresetSelect"
			/>
			<UPopover v-model:open="popoverOpen" :content="{ align: 'end' }" :modal="true">
				<UButton icon="i-lucide-calendar" color="neutral" variant="outline" size="md" class="min-h-11 min-w-11 shrink-0 justify-center" :disabled="disabled" :aria-label="`${t('components.dateRange.custom')} · ${rangeLabel}`" />
				<template #content>
					<div class="p-2">
						<ZDateRangePicker :model-value="draftForPicker" :min-date="minDate" :max-date="maxDate" @update:model-value="onDraftUpdate" @close="applyCalendar" />
						<div class="flex justify-end gap-2 pt-2 border-t border-default mt-2">
							<UButton :label="t('common.cancel')" color="neutral" variant="ghost" class="max-lg:min-h-11" @click="popoverOpen = false" />
							<UButton :label="t('common.apply')" color="primary" class="max-lg:min-h-11" @click="applyCalendar" />
						</div>
					</div>
				</template>
			</UPopover>
			<p v-if="selectedPresetKey === 'custom'" class="basis-full text-xs text-muted">{{ rangeLabel }}</p>
		</template>
		<!-- Desktop: optional preset buttons + date range popover; mobile w/ hidePresets: popover only (same as desktop row) -->
		<template v-else>
			<template v-for="preset in presets" :key="preset.key">
				<UButton
					v-if="!hidePresets && !isMobile"
					:label="t(`components.dateRange.${preset.key}`)"
					color="primary"
					:variant="selectedPresetKey === preset.key ? 'solid' : 'soft'"
					size="xs"
					:disabled="disabled"
					@click="applyPreset(preset)"
				/>
			</template>
			<UPopover v-model:open="popoverOpen" :content="{ align: 'end' }" :modal="true">
				<UButton icon="i-lucide-calendar" color="neutral" variant="outline" class="group min-w-0 justify-between max-lg:min-h-11 lg:min-w-56" :disabled="disabled">
					<span class="truncate">
						{{ rangeLabel }}
					</span>
					<UIcon name="i-lucide-chevron-down" class="shrink-0 size-5 text-dimmed group-data-[state=open]:rotate-180 transition-transform" />
				</UButton>
				<template #content>
					<div class="p-2">
						<ZDateRangePicker :model-value="draftForPicker" :min-date="minDate" :max-date="maxDate" @update:model-value="onDraftUpdate" @close="applyCalendar" />
						<div class="flex justify-end gap-2 pt-2 border-t border-default mt-2">
							<UButton :label="t('common.cancel')" color="neutral" variant="ghost" class="max-lg:min-h-11" @click="popoverOpen = false" />
							<UButton :label="t('common.apply')" color="primary" class="max-lg:min-h-11" @click="applyCalendar" />
						</div>
					</div>
				</template>
			</UPopover>
		</template>
	</div>
</template>

<script setup lang="ts">
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, subWeeks, isSameDay } from 'date-fns';
import { getFormattedDate } from 'yeppi-common';
import type { Range } from '~/utils/interface';
import type { DateRange as PickerDateRange } from '~/components/Z/DateRangePicker.vue';

const model = defineModel<Range>({ required: true });

const props = withDefaults(
	defineProps<{
		/** When true, preset shortcuts are hidden (desktop chips + mobile preset select). Custom range popover remains. */
		hidePresets?: boolean;
		disabled?: boolean;
		minDate?: Date;
		maxDate?: Date;
		referenceDate?: Date;
	}>(),
	{
		hidePresets: false,
	},
);

const { t } = useI18n();

const now = () => props.referenceDate ?? new Date();
const presetDefinitions = [
	{ key: 'today', getRange: () => ({ start: startOfDay(now()), end: endOfDay(now()) }) },
	{
		key: 'yesterday',
		getRange: () => {
			const d = new Date(now());
			d.setDate(d.getDate() - 1);
			return { start: startOfDay(d), end: endOfDay(d) };
		},
	},
	{
		key: 'tomorrow',
		getRange: () => {
			const d = new Date(now());
			d.setDate(d.getDate() + 1);
			return { start: startOfDay(d), end: endOfDay(d) };
		},
	},
	{
		key: 'thisWeek',
		getRange: () => ({
			start: startOfWeek(now(), { weekStartsOn: 1 }),
			end: endOfWeek(now(), { weekStartsOn: 1 }),
		}),
	},
	{
		key: 'lastWeek',
		getRange: () => {
			const lastWeek = subWeeks(now(), 1);
			return {
				start: startOfWeek(lastWeek, { weekStartsOn: 1 }),
				end: endOfWeek(lastWeek, { weekStartsOn: 1 }),
			};
		},
	},
	{
		key: 'thisMonth',
		getRange: () => ({
			start: startOfMonth(now()),
			end: endOfMonth(now()),
		}),
	},
	{
		key: 'thisYear',
		getRange: () => ({
			start: startOfYear(now()),
			end: endOfYear(now()),
		}),
	},
];

function getBoundedRange(range: { start: Date; end: Date }) {
	const minDate = props.minDate && startOfDay(props.minDate);
	const maxDate = props.maxDate && endOfDay(props.maxDate);
	const start = minDate && range.start < minDate ? minDate : range.start;
	const end = maxDate && range.end > maxDate ? maxDate : range.end;
	return start <= end ? { start, end } : undefined;
}

const presets = computed(() => presetDefinitions.filter((preset) => getBoundedRange(preset.getRange())));

const rangeLabel = computed(() => {
	const { start, end } = model.value;
	if (!start) return t('components.filter.selectDateRange');
	// Single date: only start, or start and end on same day
	if (!end || isSameDay(start, end)) {
		return getFormattedDate(start, 'dd-MM-yyyy');
	}
	return `${getFormattedDate(start, 'dd-MM-yyyy')} - ${getFormattedDate(end, 'dd-MM-yyyy')}`;
});

// Mobile: sm breakpoint (640px)
const isMobile = ref(false);
const checkMobile = () => {
	isMobile.value = typeof window !== 'undefined' && window.innerWidth < 640;
};
onMounted(() => {
	checkMobile();
	if (typeof window !== 'undefined') window.addEventListener('resize', checkMobile);
});
onUnmounted(() => {
	if (typeof window !== 'undefined') window.removeEventListener('resize', checkMobile);
});

// Mobile USelect: presets + custom option
const presetSelectItems = computed(() => [
	...presets.value.map((p) => ({ value: p.key, label: t(`components.dateRange.${p.key}`) })),
	{ value: 'custom', label: t('components.dateRange.custom') },
]);

const selectedPresetKey = computed(() => {
	const matched = presets.value.find(isPresetActive);
	return matched?.key ?? 'custom';
});

const onPresetSelect = (value: string) => {
	if (value === 'custom') {
		popoverOpen.value = true;
		return;
	}
	const preset = presets.value.find((p) => p.key === value);
	if (preset) applyPreset(preset);
};

const popoverOpen = ref(false);

// Draft range for calendar popover; only committed to model on Apply or when picker emits close
const draftRange = ref<Range>({ start: undefined, end: undefined });

watch(popoverOpen, (open) => {
	if (open) {
		draftRange.value = {
			start: model.value?.start,
			end: model.value?.end,
		};
	}
});

// Adapter for ZDateRangePicker (expects start/end as Date | null)
const draftForPicker = computed<PickerDateRange | null>(() => ({
	start: draftRange.value?.start ?? null,
	end: draftRange.value?.end ?? null,
}));

const onDraftUpdate = (v: PickerDateRange | null) => {
	if (!v) {
		draftRange.value = { start: undefined, end: undefined };
		return;
	}
	draftRange.value = {
		start: v.start ?? undefined,
		end: v.end ?? undefined,
	};
};

function isPresetActive(preset: (typeof presets.value)[number]) {
	const { start, end } = model.value;
	const presetRange = getBoundedRange(preset.getRange());
	return Boolean(start && end && presetRange && isSameDay(start, presetRange.start) && isSameDay(end, presetRange.end));
}

const applyPreset = (preset: (typeof presets.value)[number]) => {
	const range = getBoundedRange(preset.getRange());
	if (range) model.value = range;
};

const applyCalendar = () => {
	const { start, end } = draftRange.value ?? {};
	// Commit single date (start only) or range (start + end; end defaults to start when missing)
	if (start) {
		const range = getBoundedRange({ start, end: end ?? start });
		if (range) model.value = range;
	}

	popoverOpen.value = false;
};
</script>
