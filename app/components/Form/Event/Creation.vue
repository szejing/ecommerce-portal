<template>
	<FormEventDetailsLayout
		ref="formRef"
		:state="form"
		:policies="policies"
		:failure="failure"
		:thumbnail-urls="thumbnailUrls"
		:thumbnail-dropzone-key="thumbnailDropzoneKey"
		@submit="save"
		@files-selected="setPendingThumbnails"
		@delete-image="removeThumbnail"
	/>
</template>

<script setup lang="ts">
const formRef = ref<{ submit: () => Promise<void> } | null>(null);
const {
	form, policies, failure, busy, thumbnailUrls, thumbnailDropzoneKey, save, setPendingThumbnails, removeThumbnail,
} = useEventCreate();

function submit() {
	return formRef.value?.submit();
}

defineExpose({ submit, busy });
</script>
