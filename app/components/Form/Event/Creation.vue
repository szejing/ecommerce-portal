<template>
	<FormEventDetailsLayout
		ref="formRef"
		v-model:preview-open="previewOpen"
		v-model:addon-requirement="addonRequirement"
		v-model:addon-quantity-mode="addonQuantityMode"
		:state="form"
		:policies="policies"
		:failure="failure"
		:thumbnail-urls="thumbnailUrls"
		:thumbnail-dropzone-key="thumbnailDropzoneKey"
		:ticket-types="ticketTypes"
		:addon-rows="isFullPackage ? addonRows : undefined"
		:busy="busy"
		:save-ticket-type="saveTicketType"
		@submit="save"
		@files-selected="setPendingThumbnails"
		@ticket-type-remove="removeTicketTypeDraft"
		@addon-add="addAddon"
		@addon-assign="assignAddon"
		@addon-move="reorderAddon"
		@addon-remove="removeAddon"
	/>
</template>

<script setup lang="ts">
import type { EventTicketTypeSave } from '~/components/Z/Modal/Event/TicketType.vue';

const previewOpen = defineModel<boolean>('previewOpen', { default: false });
const formRef = ref<{ submit: () => Promise<void> } | null>(null);
const {
	form, policies, failure, busy, thumbnailUrls, thumbnailDropzoneKey, save, setPendingThumbnails,
	ticketTypes, saveTicketTypeDraft, removeTicketTypeDraft,
	isFullPackage, addonRequirement, addonQuantityMode, addonRows, addAddon, assignAddon, reorderAddon, removeAddon,
} = useEventCreate();

function saveTicketType(payload: EventTicketTypeSave) {
	saveTicketTypeDraft(payload);
	return Promise.resolve('');
}

function submit() {
	return formRef.value?.submit();
}

defineExpose({ submit, busy });
</script>
