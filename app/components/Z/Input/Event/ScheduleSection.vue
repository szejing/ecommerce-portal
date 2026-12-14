<template>
	<UCard>
		<template #header>
			<h2 class="font-semibold text-highlighted">{{ t('eventManagement.schedule') }}</h2>
		</template>

		<div class="@container space-y-5">
			<div class="grid min-w-0 items-start gap-4 @min-[39rem]:grid-cols-2">
				<ZInputEventScheduleRangeField
					v-model:start="state.starts_at"
					v-model:end="state.ends_at"
					name="starts_at"
					:label="t('eventManagement.reviewEventDate')"
					:start-label="t('eventManagement.starts')"
					:end-label="t('eventManagement.ends')"
					required
					:disabled="cancelled"
				/>
				<ZInputEventScheduleRangeField
					v-model:start="state.sales_start"
					v-model:end="state.sales_end"
					name="sales_start"
					:label="t('eventManagement.reviewSalesDate')"
					:start-label="t('eventManagement.salesOpen')"
					:end-label="t('eventManagement.salesClose')"
					:help="t('eventManagement.salesWindowHelp')"
					:clearable="!enabled"
					:disabled="cancelled"
				/>
			</div>

			<div class="grid items-center gap-4 border-t border-default pt-5 @min-[39rem]:grid-cols-2">
				<USwitch
					v-model="enabled"
					:label="t('eventManagement.enableEarlyBird')"
					:disabled="cancelled || (!enabled && !available)"
					:description="t(available ? 'eventManagement.earlyBirdHelp' : 'eventManagement.earlyBirdRequiresSales')"
					class="min-h-11 items-center"
					:ui="{ description: 'mt-1 text-[0.8125rem] leading-5 font-normal text-toned text-pretty' }"
				/>
				<UFormField v-if="enabled" name="early_bird_start" :label="t('eventManagement.earlyEnd')" required>
					<template #default="{ error }">
						<UPopover v-model:open="open" :modal="true" :content="{ align: 'start', side: 'bottom', collisionPadding: 12 }" class="block w-full">
							<UButton
								type="button"
								:color="error ? 'error' : 'neutral'"
								:aria-invalid="error ? true : undefined"
								:aria-description="typeof error === 'string' ? error : undefined"
								:aria-label="`${t('eventManagement.earlyEnd')}, ${cutoffLabel}`"
								aria-required="true"
								variant="outline"
								block
								class="min-w-0 items-center justify-start gap-2.5 px-2.5 py-1.5 text-left font-normal max-lg:min-h-11"
								:ui="{ base: '!h-auto min-h-[38px] hover:!bg-default active:!bg-default focus-visible:!ring-primary focus-visible:!outline-primary/25' }"
								:disabled="cancelled || !available"
							>
								<span class="flex min-w-0 flex-1 items-center gap-2.5">
									<UIcon name="i-lucide-calendar" class="block size-4 shrink-0 text-muted" aria-hidden="true" />
									<span class="truncate text-sm leading-5" :class="cutoff ? 'font-medium text-default' : 'text-dimmed'">{{ cutoffLabel }}</span>
								</span>
							</UButton>
							<template #content>
								<div class="max-h-[min(36rem,calc(100dvh-1.5rem))] w-80 max-w-[calc(100vw-1.5rem)] overflow-auto p-3">
									<ZDatePicker :model-value="cutoff" :min-date="first" :max-date="lastCutoff" @update:model-value="selectEnd" @close="open = false" />
								</div>
							</template>
						</UPopover>
					</template>
				</UFormField>
			</div>

			<dl v-if="enabled && first && last && cutoff && regularStart && valid" aria-live="polite" aria-atomic="true" class="grid gap-4 text-sm tabular-nums @min-[39rem]:grid-cols-2">
				<div class="rounded-lg bg-primary/5 px-3 py-2">
					<dt class="flex items-center gap-1 text-xs font-medium text-primary">
						<UIcon name="i-lucide-alarm-clock" class="size-4" aria-hidden="true" />
						{{ t('eventManagement.earlyBirdWindow') }}
					</dt>
					<dd class="mt-1 font-semibold text-highlighted">{{ formatRange(first, cutoff) }}</dd>
				</div>
				<div class="rounded-lg bg-elevated/50 px-3 py-2">
					<dt class="flex items-center gap-1 text-xs font-medium text-toned">
						<UIcon name="i-lucide-ticket" class="size-4" aria-hidden="true" />
						{{ t('eventManagement.regularPrice') }}
					</dt>
					<dd class="mt-1 font-semibold text-highlighted">{{ formatRange(regularStart, last) }}</dd>
				</div>
			</dl>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import { readEventScheduleInput, writeEventScheduleInput, type EventScheduleField } from '~/utils/event-form';

export type EventScheduleSectionState = { timezone: string } & Record<EventScheduleField, string>;

const props = withDefaults(
	defineProps<{
		state: EventScheduleSectionState;
		cancelled?: boolean;
	}>(),
	{ cancelled: false },
);

const state = toRef(props, 'state');
const { t, locale } = useI18n();

const open = ref(false);
const enabled = computed({
	get: () => Boolean(state.value.early_bird_start || state.value.early_bird_end),
	set(active: boolean) {
		state.value.early_bird_start = active ? state.value.sales_start : '';
		if (!active) state.value.early_bird_end = '';
	},
});

watch(() => state.value.sales_start, (start) => {
	if (enabled.value) state.value.early_bird_start = start;
});

function day(value: string, offset = 0) {
	const parts = readEventScheduleInput(value);
	return parts ? new Date(parts.year, parts.month - 1, parts.day + offset) : null;
}

const first = computed(() => day(state.value.sales_start));
const salesEnd = computed(() => state.value.sales_end || state.value.ends_at);
const last = computed(() => day(salesEnd.value));
const lastCutoff = computed(() => day(salesEnd.value, -1));
const cutoff = computed(() => day(state.value.early_bird_end));
const cutoffLabel = computed(() => cutoff.value ? formatDate(cutoff.value) : t('eventManagement.chooseDate'));
const regularStart = computed(() => day(state.value.early_bird_end, 1));
const available = computed(() => first.value && last.value && first.value < last.value);
const valid = computed(() => first.value && last.value && cutoff.value && first.value <= cutoff.value && cutoff.value < last.value);

function selectEnd(date: Date | null) {
	if (!date) return;
	state.value.early_bird_end = writeEventScheduleInput({ year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() }, '23:59');
}

function formatDate(date: Date) {
	return date.toLocaleDateString(locale.value, { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatRange(start: Date, end: Date) {
	return start.getTime() === end.getTime() ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`;
}
</script>
