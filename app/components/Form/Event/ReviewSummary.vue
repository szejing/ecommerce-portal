<template>
	<UModal
		v-model:open="open"
		:title="t('eventManagement.storefrontPreview')"
		:ui="{
			overlay: 'bg-black/70',
			content: 'w-[90vw] max-w-none lg:w-[80vw]',
			body: '@container bg-white p-0 sm:p-0',
			header: 'gap-2',
		}"
	>
		<template v-if="imageUrls.length > 1" #actions>
			<div class="ms-auto me-9 flex shrink-0 items-center gap-1">
				<UButton
					icon="i-lucide-chevron-left"
					color="neutral"
					variant="ghost"
					:aria-label="t('eventManagement.previousImage')"
					@click="selectedImage = (selectedImage + imageUrls.length - 1) % imageUrls.length"
				/>
				<span class="text-sm tabular-nums" aria-live="polite">{{ selectedImage + 1 }} / {{ imageUrls.length }}</span>
				<UButton
					icon="i-lucide-chevron-right"
					color="neutral"
					variant="ghost"
					:aria-label="t('eventManagement.nextImage')"
					@click="selectedImage = (selectedImage + 1) % imageUrls.length"
				/>
			</div>
		</template>
		<template #body>
			<StorefrontPreview :state="state" :cover="imageUrls[selectedImage]" :ticket-types="ticketTypes" />
		</template>
	</UModal>
</template>

<script setup lang="ts">
import StorefrontPreview from './StorefrontPreview.vue';
import type { EventDetailsForm, EventTicketTypeInput } from '~/utils/event-form';

const props = defineProps<{
	state: EventDetailsForm;
	imageUrls: string[];
	ticketTypes: EventTicketTypeInput[];
}>();
const { t } = useI18n();
const open = defineModel<boolean>('open', { default: false });
const selectedImage = ref(0);
watch([open, () => props.imageUrls], () => {
	selectedImage.value = 0;
});
</script>
