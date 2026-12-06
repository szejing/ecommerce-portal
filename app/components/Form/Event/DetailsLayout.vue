<template>
	<div ref="rootRef" class="event-details-layout grid grid-cols-1 gap-4 mb-6 lg:grid-cols-12 lg:gap-6">
		<aside class="min-w-0 lg:col-span-2">
			<div class="flex items-end gap-2 lg:hidden">
				<UFormField :label="t('eventManagement.formSections')" class="min-w-0 flex-1">
					<USelect :model-value="activeSection" :items="sections" value-key="id" label-key="label" class="w-full" :ui="{ base: 'min-h-11 text-base' }" @update:model-value="scrollToSection($event)" />
				</UFormField>
				<UButton color="neutral" variant="outline" icon="i-lucide-clipboard-check" class="min-h-11 shrink-0" @click="scrollToSection('event-section-review')">{{ t('eventManagement.reviewAction') }}</UButton>
			</div>
			<nav :aria-label="t('eventManagement.formSections')" class="hidden gap-2 lg:sticky lg:top-4 lg:flex lg:flex-col">
				<button
					v-for="(section, index) in sections"
					:key="section.id"
					type="button"
					:aria-current="activeSection === section.id ? 'location' : undefined"
					:aria-controls="section.id"
					class="flex min-h-11 items-center gap-3 rounded-lg px-4 py-3 text-left cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					:class="activeSection === section.id ? 'bg-primary text-inverted shadow-md' : 'text-default hover:bg-elevated'"
					@click="scrollToSection(section.id)"
				>
					<span class="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold" :class="activeSection === section.id ? 'bg-default text-primary' : 'bg-accented text-toned'">{{ index + 1 }}</span>
					<span class="min-w-0 text-sm font-medium">{{ section.label }}</span>
				</button>
			</nav>
		</aside>

		<div class="min-w-0 space-y-6 lg:col-span-7">
			<UForm id="event-details-form" ref="formRef" :state="state" class="space-y-6" @submit="emit('submit')">
				<UAlert v-if="failure" color="error" :title="failure" role="alert" />
				<section id="event-section-details" tabindex="-1" class="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-primary" :aria-label="t('eventManagement.eventDetails')">
					<ZInputEventDetailsSection
						:state="state"
						:cancelled="cancelled"
						:thumbnail-urls="thumbnailUrls"
						:thumbnail-dropzone-key="thumbnailDropzoneKey"
						@files-selected="onFilesSelected"
						@delete-image="emit('delete-image', $event)"
					/>
				</section>
				<section id="event-section-schedule" tabindex="-1" class="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-primary" :aria-label="t('eventManagement.schedule')">
					<ZInputEventScheduleSection :state="state" :cancelled="cancelled" />
				</section>
				<section v-if="slots['ticket-types']" id="event-section-ticket-types" tabindex="-1" class="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-primary" :aria-label="t('eventManagement.ticketTypes')">
					<slot name="ticket-types" />
				</section>
				<section id="event-section-participants" tabindex="-1" class="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-primary" :aria-label="t('eventManagement.participantInfo')">
					<ZInputEventParticipantSection :state="state" :policies="policies" :cancelled="cancelled" />
				</section>
			</UForm>
			<section v-if="$slots.policy" id="event-section-policy" tabindex="-1" class="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-primary" :aria-label="t('eventManagement.policy')">
				<slot name="policy" />
			</section>
		</div>

		<aside id="event-section-review" tabindex="-1" :aria-label="t('eventManagement.reviewTitle')" class="min-w-0 scroll-mt-4 rounded-xl focus-visible:outline-2 focus-visible:outline-primary lg:col-span-3">
			<FormEventReviewSummary :state="state" :policies="policies" :image-urls="reviewImageUrls" :ticket-types="slots['ticket-types'] ? ticketTypes : undefined" class="lg:sticky lg:top-4" />
		</aside>
	</div>
</template>

<script setup lang="ts">
import type { EventDetailsForm, EventPolicyOption, EventTicketTypeInput } from '~/utils/event-form';

const props = withDefaults(defineProps<{
	state: EventDetailsForm;
	policies: EventPolicyOption[];
	thumbnailUrls: string[];
	thumbnailDropzoneKey: number;
	ticketTypes?: EventTicketTypeInput[];
	cancelled?: boolean;
	failure?: string;
}>(), { cancelled: false, failure: '', ticketTypes: () => [] });
const emit = defineEmits<{
	'submit': [];
	'files-selected': [files: File[]];
	'delete-image': [removed: unknown];
}>();
const slots = useSlots();
const { t } = useI18n();
const rootRef = ref<HTMLElement | null>(null);
const formRef = ref<{ submit: () => Promise<void> } | null>(null);
const sections = computed(() => [
	{ id: 'event-section-details', label: t('eventManagement.eventDetails') },
	{ id: 'event-section-schedule', label: t('eventManagement.schedule') },
	...(slots['ticket-types'] ? [{ id: 'event-section-ticket-types', label: t('eventManagement.ticketTypes') }] : []),
	{ id: 'event-section-participants', label: t('eventManagement.participantInfo') },
	...(slots.policy ? [{ id: 'event-section-policy', label: t('eventManagement.policy') }] : []),
]);
const activeSection = ref('event-section-details');
const pendingImageUrls = ref<string[]>([]);
const reviewImageUrls = computed(() => [...props.thumbnailUrls, ...pendingImageUrls.value]);

function onFilesSelected(files: File[]) {
	pendingImageUrls.value.forEach(url => URL.revokeObjectURL(url));
	pendingImageUrls.value = files.map(file => URL.createObjectURL(file));
	emit('files-selected', files);
}

watch(() => props.thumbnailDropzoneKey, () => {
	pendingImageUrls.value.forEach(url => URL.revokeObjectURL(url));
	pendingImageUrls.value = [];
});

function scrollToSection(id: string) {
	const element = document.getElementById(id);
	if (!element) return;
	if (sections.value.some(section => section.id === id)) activeSection.value = id;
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
onMounted(() => {
	observer = new IntersectionObserver((entries) => {
		for (const entry of entries) {
			if (entry.isIntersecting) visibleSections.add(entry.target.id);
			else visibleSections.delete(entry.target.id);
		}
		const firstVisible = sections.value.find(section => visibleSections.has(section.id));
		if (firstVisible) activeSection.value = firstVisible.id;
	}, { rootMargin: '-16px 0px -45% 0px' });
	rootRef.value?.querySelectorAll('section[id]').forEach(section => observer?.observe(section));
});
onBeforeUnmount(() => {
	observer?.disconnect();
	pendingImageUrls.value.forEach(url => URL.revokeObjectURL(url));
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
