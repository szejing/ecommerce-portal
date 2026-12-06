<template>
	<FormEventDetailsLayout
		ref="formRef"
		:state="form"
		:policies="policies"
		:failure="failure"
		:thumbnail-urls="thumbnailUrls"
		:thumbnail-dropzone-key="thumbnailDropzoneKey"
		:ticket-types="ticketTypes"
		@submit="submitEvent"
		@files-selected="setPendingThumbnails"
		@delete-image="removeThumbnail"
	>
		<template #ticket-types>
			<ZInputEventTicketTypesSection
				ref="ticketSectionRef"
				v-model:editor-open="ticketEditorOpen"
				:rows="ticketTypes"
				@save="saveTicketTypeDraft"
				@remove="removeTicketTypeDraft"
			/>
		</template>
	</FormEventDetailsLayout>
</template>

<script setup lang="ts">
const formRef = ref<{ submit: () => Promise<void> } | null>(null);
const ticketSectionRef = ref<{ commit: () => void } | null>(null);
const {
	form, policies, failure, busy, thumbnailUrls, thumbnailDropzoneKey, save, setPendingThumbnails, removeThumbnail,
	ticketTypes, ticketEditorOpen, saveTicketTypeDraft, removeTicketTypeDraft,
} = useEventCreate();

function submitEvent() {
	if (ticketEditorOpen.value) {
		ticketSectionRef.value?.commit();
		if (ticketEditorOpen.value) return;
	}
	return save();
}

function submit() {
	return formRef.value?.submit();
}

defineExpose({ submit, busy });
</script>
