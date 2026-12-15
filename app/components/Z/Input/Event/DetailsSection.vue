<template>
	<UCard :key="thumbnailDropzoneKey" class="mb-6">
		<template #header><h2 class="font-semibold text-highlighted">{{ t('components.productUpdate.thumbnailLabel') }}</h2></template>
		<div class="space-y-5">
			<UFormField name="thumbnails" :help="t('eventManagement.thumbnailRatio')">
				<ZDropzone
					class="event-thumbnails"
					description=""
					:disabled="cancelled"
					:existing-images="savedCover"
					@files-selected="selectCover"
					@delete-image="selectCover([], [])"
				/>
			</UFormField>
			<UFormField :label="t('components.productUpdate.galleryLabel')" :help="t('eventManagement.thumbnailsHelp', { count: EVENT_THUMBNAIL_MAX - 1 })">
				<ZDropzone
					multiple
					description=""
					:max-images="EVENT_THUMBNAIL_MAX - 1"
					:disabled="cancelled"
					:existing-images="savedGallery"
					@files-selected="selectGallery"
					@delete-image="removeGalleryImage"
				/>
			</UFormField>
		</div>
	</UCard>
	<UCard>
		<template #header><h2 class="font-semibold text-highlighted">{{ t('eventManagement.eventDetails') }}</h2></template>
		<div class="grid gap-4 sm:grid-cols-2">
			<UFormField :label="t('eventManagement.name')" name="name" required>
				<UInput v-model="state.name" class="w-full" :disabled="cancelled" maxlength="200" />
			</UFormField>
			<UFormField :label="t('eventManagement.venue')" name="venue" required>
				<UInput v-model="state.venue" class="w-full" :disabled="cancelled" />
			</UFormField>
			<UFormField :label="t('components.zInput.latitude')" name="latitude">
				<UInput
					:model-value="state.latitude?.toString() ?? ''"
					class="w-full"
					type="number"
					step="any"
					:disabled="cancelled"
					:placeholder="t('components.zInput.latitude')"
					@update:model-value="state.latitude = parseOptionalCoord($event)"
				/>
			</UFormField>
			<UFormField :label="t('components.zInput.longitude')" name="longitude">
				<UInput
					:model-value="state.longitude?.toString() ?? ''"
					class="w-full"
					type="number"
					step="any"
					:disabled="cancelled"
					:placeholder="t('components.zInput.longitude')"
					@update:model-value="state.longitude = parseOptionalCoord($event)"
				/>
			</UFormField>
			<UFormField :label="t('eventManagement.description')" name="description" class="sm:col-span-2">
				<ZInputProductLongDescriptionEditor
					:model-value="state.description"
					allow-images
					:image-directory="`${dir.events}/descriptions`"
					:read-only="cancelled"
					:placeholder="t('eventManagement.descriptionPlaceholder')"
					@update:model-value="state.description = $event"
				/>
			</UFormField>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import { dir } from '~/utils/constants/dir';
import { parseOptionalCoord } from '~/utils/event-form';
import { EVENT_THUMBNAIL_MAX, withoutEventThumbnail } from '~/utils/event-thumbnails';

export type EventDetailsSectionState = {
	name: string;
	venue: string;
	description: string;
	latitude: number | null;
	longitude: number | null;
};

const props = withDefaults(defineProps<{
	state: EventDetailsSectionState;
	thumbnailUrls: string[];
	thumbnailDropzoneKey: number;
	cancelled?: boolean;
}>(), { cancelled: false });

const state = toRef(props, 'state');

const emit = defineEmits<{
	'files-selected': [images: (string | File)[], previews: string[]];
}>();

const savedCover = ref<string[]>([]);
const savedGallery = ref<string[]>([]);
const coverFiles = ref<File[]>([]);
const coverPreviews = ref<string[]>([]);
const galleryFiles = ref<File[]>([]);
const galleryPreviews = ref<string[]>([]);

watch(() => props.thumbnailDropzoneKey, () => {
	savedCover.value = props.thumbnailUrls.slice(0, 1);
	savedGallery.value = props.thumbnailUrls.slice(1);
	coverFiles.value = [];
	coverPreviews.value = [];
	galleryFiles.value = [];
	galleryPreviews.value = [];
}, { immediate: true });

function selectCover(files: File[], previews: string[]) {
	savedCover.value = [];
	coverFiles.value = files;
	coverPreviews.value = previews;
	emitImages();
}

function selectGallery(files: File[], previews: string[]) {
	galleryFiles.value = files;
	galleryPreviews.value = previews;
	emitImages();
}

function removeGalleryImage(removed: unknown) {
	savedGallery.value = withoutEventThumbnail(savedGallery.value, removed);
	emitImages();
}

function emitImages() {
	emit('files-selected',
		[...savedCover.value, ...coverFiles.value, ...savedGallery.value, ...galleryFiles.value],
		[...savedCover.value, ...coverPreviews.value, ...savedGallery.value, ...galleryPreviews.value],
	);
}

const { t } = useI18n();
</script>

<style scoped>
.event-thumbnails :deep(.custom-dropzone:not(.has-content)) {
	display: grid;
	align-items: center;
	min-height: 13rem;
}

.event-thumbnails :deep(.preview-item) {
	width: 100%;
	min-width: 0;
}

.event-thumbnails :deep(.preview-item-container) {
	width: 100%;
	height: auto;
	aspect-ratio: 2;
}

.event-thumbnails :deep(.preview-item-container img) {
	object-fit: cover;
}

@media (min-width: 640px) {
	.event-thumbnails :deep(.preview-item-container) {
		aspect-ratio: 2.5;
	}
}
</style>
