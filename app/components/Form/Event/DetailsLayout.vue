<template>
	<div ref="rootRef" class="event-details-layout grid grid-cols-1 gap-4 mb-6 lg:grid-cols-12 lg:gap-6">
		<aside class="min-w-0 lg:col-span-2">
			<div class="flex items-end gap-2 lg:hidden">
				<UFormField :label="t('eventManagement.formSections')" class="min-w-0 flex-1">
					<USelect
						:model-value="activeSection"
						:items="sections"
						value-key="id"
						label-key="name"
						class="w-full"
						:ui="{ base: 'min-h-11 text-base' }"
						@update:model-value="scrollToSection($event)"
					/>
				</UFormField>
				<UButton color="neutral" variant="outline" icon="i-lucide-clipboard-check" class="min-h-11 shrink-0" @click="scrollToSection('event-section-review')">
					{{ t('eventManagement.reviewAction') }}
				</UButton>
			</div>
			<div class="sticky top-4 hidden lg:block">
				<UStepper
					:model-value="activeSection"
					:items="sectionSteps"
					orientation="vertical"
					:linear="false"
					size="sm"
					class="w-full"
					:ui="{ root: 'w-full', header: 'w-full', item: 'w-full', wrapper: 'min-w-0 mt-0' }"
					@update:model-value="onSectionSelect"
				>
					<template #wrapper="{ item }">
						<div class="min-w-0 cursor-pointer" @click="onSectionSelect(item.value)">
							<div class="flex items-center gap-1">
								<span class="truncate text-sm font-medium">{{ item.title }}</span>
								<span v-if="item.required" class="text-xs text-error">*</span>
							</div>
							<p class="truncate text-xs text-muted">{{ item.description }}</p>
						</div>
					</template>
				</UStepper>
			</div>
		</aside>

		<div class="min-w-0 space-y-6 lg:col-span-7">
			<UForm id="event-details-form" ref="formRef" :state="state" :validate="validateDetails" class="space-y-6" @error="onError" @submit="emit('submit')">
				<UAlert v-if="failure" color="error" :title="failure" role="alert" />
				<section
					id="event-section-details"
					tabindex="-1"
					class="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
					:aria-label="t('eventManagement.eventDetails')"
				>
					<ZInputEventDetailsSection
						:state="state"
						:cancelled="cancelled"
						:thumbnail-urls="thumbnailUrls"
						:thumbnail-dropzone-key="thumbnailDropzoneKey"
						@files-selected="onFilesSelected"
						@delete-image="emit('delete-image', $event)"
					/>
				</section>
				<section
					id="event-section-schedule"
					tabindex="-1"
					class="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
					:aria-label="t('eventManagement.schedule')"
				>
					<ZInputEventScheduleSection :state="state" :cancelled="cancelled" />
				</section>
				<section
					id="event-section-ticket-types"
					tabindex="-1"
					class="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
					:aria-label="t('eventManagement.ticketTypes')"
				>
					<ZInputEventTicketTypesSection
						v-model:editor-open="ticketEditorOpen"
						:rows="ticketTypes"
						:cancelled="cancelled"
						:persisted="ticketPersisted"
						:save="saveTicketType"
						@remove="emit('ticket-type-remove', $event)"
					/>
				</section>
				<section
					v-if="addonRows"
					id="event-section-addons"
					ref="addonSectionRef"
					tabindex="-1"
					class="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
					:aria-label="t('eventManagement.addons.title')"
				>
					<ZInputEventAddonsSection
						v-model:requirement="addonRequirement"
						v-model:quantity-mode="addonQuantityMode"
						:addons="addonRows"
						:ticket-types="ticketTypes"
						:cancelled="cancelled"
						:busy="busy"
						:show-save="Boolean(saveAddons)"
						@assign="(code, ids) => emit('addon-assign', code, ids)"
						@add="emit('addon-add', $event)"
						@move="(index, direction) => emit('addon-move', index, direction)"
						@remove="emit('addon-remove', $event)"
						@save="saveAddons?.()"
					/>
				</section>
				<section
					id="event-section-additional-settings"
					tabindex="-1"
					class="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
					:aria-label="t('eventManagement.additionalSettings')"
				>
					<ZInputEventAdditionalSettingSection :state="state" :policies="policies" :cancelled="cancelled" />
				</section>
			</UForm>
			<section
				v-if="$slots.policy"
				id="event-section-policy"
				tabindex="-1"
				class="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
				:aria-label="t('eventManagement.policy')"
			>
				<slot name="policy" />
			</section>
		</div>

		<aside
			id="event-section-review"
			tabindex="-1"
			:aria-label="t('eventManagement.reviewTitle')"
			class="min-w-0 scroll-mt-4 rounded-xl focus-visible:outline-2 focus-visible:outline-primary lg:col-span-3"
		>
			<div class="lg:sticky lg:top-4">
				<FormEventReviewSummary :state="state" :policies="policies" :image-urls="reviewImageUrls" :ticket-types="ticketTypes" />
			</div>
		</aside>
	</div>
</template>

<script lang="ts" setup>
import type { FormErrorEvent } from '#ui/types';
import type { StepperItem } from '@nuxt/ui';
import type { EventAddonQuantityMode, EventAddonRequirement } from 'yeppi-common';
import type { EventTicketTypeSave } from '~/components/Z/Modal/Event/TicketType.vue';
import type { EventAddonRow, EventPolicyOption, EventTicketTypeInput } from '~/utils/event-form';
import type { EventDetailsForm } from '~/utils/types/form/event-creation';
import type { Product } from '~/utils/types/product';

const { t } = useI18n();

export type EventDetailsLayoutState = EventDetailsForm;

type TicketTypeRow = EventTicketTypeInput & { id?: string; key?: string };

const props = withDefaults(
	defineProps<{
		state: EventDetailsLayoutState;
		policies: EventPolicyOption[];
		thumbnailUrls: string[];
		thumbnailDropzoneKey: number;
		ticketTypes?: TicketTypeRow[];
		ticketPersisted?: boolean;
		addonRows?: EventAddonRow[];
		saveAddons?: () => Promise<void>;
		saveTicketType: (payload: EventTicketTypeSave) => Promise<string>;
		busy?: boolean;
		cancelled?: boolean;
		failure?: string;
	}>(),
	{
		cancelled: false,
		failure: '',
		ticketTypes: () => [],
		ticketPersisted: false,
		busy: false,
	},
);

const emit = defineEmits<{
	'submit': [];
	'files-selected': [files: File[]];
	'delete-image': [removed: unknown];
	'ticket-type-remove': [key: string];
	'addon-add': [product: Product];
	'addon-assign': [code: string, ids: string[]];
	'addon-move': [index: number, direction: -1 | 1];
	'addon-remove': [productCode: string];
}>();

const addonRequirement = defineModel<EventAddonRequirement>('addonRequirement', { required: true });
const addonQuantityMode = defineModel<EventAddonQuantityMode>('addonQuantityMode', { required: true });
const ticketEditorOpen = defineModel<boolean>('ticketEditorOpen', { default: false });
const slots = useSlots();
const state = toRef(props, 'state');
const rootRef = ref<HTMLElement | null>(null);
const addonSectionRef = ref<HTMLElement | null>(null);
const formRef = ref<{ submit: () => Promise<void>; validate: (opts: { name: string[]; silent: true }) => Promise<unknown> } | null>(null);

function validateDetails(form: EventDetailsForm) {
	const errors = [];
	if (!form.name.trim()) errors.push({ name: 'name', message: t('eventManagement.eventNameRequired') });
	if (!form.venue.trim()) errors.push({ name: 'venue', message: t('eventManagement.venueRequired') });
	else if (form.venue.length > 1000) errors.push({ name: 'venue', message: t('eventManagement.venueTooLong') });
	if (form.latitude != null && Math.abs(form.latitude) > 90) errors.push({ name: 'latitude', message: t('eventManagement.latitudeInvalid') });
	if (form.longitude != null && Math.abs(form.longitude) > 180) errors.push({ name: 'longitude', message: t('eventManagement.longitudeInvalid') });
	if (!form.starts_at || !form.ends_at) errors.push({ name: 'starts_at', message: t('eventManagement.eventRangeRequired') });
	else if (form.ends_at <= form.starts_at) errors.push({ name: 'starts_at', message: t('eventManagement.eventRangeInvalid') });
	if (form.sales_end && (form.sales_end <= form.sales_start || (form.ends_at && form.sales_end > form.ends_at))) {
		errors.push({ name: 'sales_start', message: t('eventManagement.salesRangeInvalid') });
	}
	const salesEnd = form.sales_end || form.ends_at;
	if (
		(form.early_bird_start || form.early_bird_end) &&
		(!form.sales_start || form.early_bird_end <= form.sales_start || form.early_bird_end.slice(0, 10) >= salesEnd.slice(0, 10))
	) {
		errors.push({ name: 'early_bird_start', message: t('eventManagement.earlyRangeInvalid') });
	}
	const url = form.livestream_url.trim();
	if (url && (url.length > 2000 || !/^https?:\/\/[^/?#\s]\S*$/i.test(url) || !URL.canParse(url))) {
		errors.push({ name: 'livestream_url', message: t('eventManagement.livestreamUrlInvalid') });
	}
	return errors;
}

function onError(event: FormErrorEvent) {
	const field = event.errors[0]?.name;
	if (field === 'livestream_url') scrollToSection('event-section-additional-settings');
	else if (field === 'starts_at' || field === 'sales_start' || field === 'early_bird_start') scrollToSection('event-section-schedule');
	else scrollToSection('event-section-details');
}

watch(() => state.value.ends_at, (end, previousEnd) => {
	const form = state.value;
	if (form.sales_start && form.sales_end === previousEnd) form.sales_end = end;
});

// Range pickers update two models without emitting a form input event.
watch(
	() => {
		const form = state.value;
		return [form.starts_at, form.ends_at, form.sales_start, form.sales_end, form.early_bird_start, form.early_bird_end];
	},
	() => formRef.value?.validate({ name: ['starts_at', 'sales_start', 'early_bird_start'], silent: true }),
);

const sections = computed(() => {
	const items = [
		{ id: 'event-section-details', name: t('eventManagement.eventDetails'), description: t('eventManagement.eventDetailsDesc'), required: true },
		{ id: 'event-section-schedule', name: t('eventManagement.schedule'), description: t('eventManagement.scheduleDesc'), required: true },
		{ id: 'event-section-ticket-types', name: t('eventManagement.ticketTypes'), description: t('eventManagement.ticketTypesDesc'), required: true },
		...(props.addonRows
			? [{ id: 'event-section-addons', name: t('eventManagement.addons.tab'), description: t('eventManagement.addons.addItem'), required: false }]
			: []),
		{
			id: 'event-section-additional-settings',
			name: t('eventManagement.additionalSettings'),
			description: t('eventManagement.additionalSettingsDesc'),
			required: false,
		},
		...(slots.policy ? [{ id: 'event-section-policy', name: t('eventManagement.policy'), description: t('eventManagement.policyDesc'), required: false }] : []),
	];
	return items;
});
const sectionSteps = computed<(StepperItem & { value: string; required: boolean })[]>(() =>
	sections.value.map((section) => ({
		value: section.id,
		title: section.name,
		description: section.description,
		required: section.required,
	})),
);
const activeSection = ref('event-section-details');
const pendingImageUrls = ref<string[]>([]);
const reviewImageUrls = computed(() => [...props.thumbnailUrls, ...pendingImageUrls.value]);

function onFilesSelected(files: File[]) {
	pendingImageUrls.value.forEach((url) => URL.revokeObjectURL(url));
	pendingImageUrls.value = files.map((file) => URL.createObjectURL(file));
	emit('files-selected', files);
}

watch(
	() => props.thumbnailDropzoneKey,
	() => {
		pendingImageUrls.value.forEach((url) => URL.revokeObjectURL(url));
		pendingImageUrls.value = [];
	},
);

function onSectionSelect(value: string | number | undefined) {
	if (typeof value !== 'string') return;
	scrollToSection(value);
}

function scrollToSection(id: string) {
	const element = document.getElementById(id);
	if (!element) return;
	if (sections.value.some((section) => section.id === id)) activeSection.value = id;
	const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
	const scroller = element.closest('[data-slot="body"]');
	// scrollIntoView also scrolls the window and stretches the area under the footer.
	if (!(scroller instanceof HTMLElement)) {
		element.scrollIntoView({ behavior, block: 'nearest' });
		element.focus({ preventScroll: true });
		return;
	}
	const padding = 16;
	const desired = scroller.scrollTop + (element.getBoundingClientRect().top - scroller.getBoundingClientRect().top) - padding;
	const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
	const pageX = window.scrollX;
	const pageY = window.scrollY;
	scroller.scrollTo({ top: Math.min(Math.max(0, desired), max), behavior });
	element.focus({ preventScroll: true });
	const pinWindow = () => {
		if (window.scrollX !== pageX || window.scrollY !== pageY) window.scrollTo(pageX, pageY);
	};
	pinWindow();
	requestAnimationFrame(pinWindow);
}

let observer: IntersectionObserver | undefined;
const visibleSections = new Set<string>();
watch(addonSectionRef, (section, previous) => {
	if (previous) {
		observer?.unobserve(previous);
		visibleSections.delete(previous.id);
		if (activeSection.value === previous.id) activeSection.value = 'event-section-details';
	}
	if (section) observer?.observe(section);
});
onMounted(() => {
	observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) visibleSections.add(entry.target.id);
				else visibleSections.delete(entry.target.id);
			}
			const firstVisible = sections.value.find((section) => visibleSections.has(section.id));
			if (firstVisible) activeSection.value = firstVisible.id;
		},
		{ rootMargin: '-16px 0px -45% 0px' },
	);
	rootRef.value?.querySelectorAll('section[id]').forEach((section) => observer?.observe(section));
});
onBeforeUnmount(() => {
	observer?.disconnect();
	pendingImageUrls.value.forEach((url) => URL.revokeObjectURL(url));
});

function submit() {
	return formRef.value?.submit();
}

defineExpose({ submit });
</script>

<style scoped>
@media (max-width: 1023px) {
	.event-details-layout :deep(input:not([type='checkbox']):not([type='radio'])),
	.event-details-layout :deep(button[role='combobox']) {
		min-height: 44px;
		font-size: 16px;
		max-width: 100%;
		min-width: 0;
	}
}
</style>
