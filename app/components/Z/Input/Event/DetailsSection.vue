<template>
	<UCard>
		<template #header><h2 class="font-semibold text-highlighted">{{ t('eventManagement.eventDetails') }}</h2></template>
		<div class="grid gap-4 sm:grid-cols-2">
			<UFormField :label="t('eventManagement.name')" name="name" required>
				<UInput v-model="state.name" class="w-full" required :disabled="cancelled" maxlength="200" />
			</UFormField>
			<UFormField :label="t('eventManagement.venue')" name="venue">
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
			<UFormField :label="t('eventManagement.thumbnails')" name="thumbnails" :help="t('eventManagement.thumbnailsHelp', { count: EVENT_THUMBNAIL_MAX })" class="sm:col-span-2">
				<ZDropzone
					:key="thumbnailDropzoneKey"
					multiple
					:max-images="EVENT_THUMBNAIL_MAX"
					:disabled="cancelled"
					:existing-images="thumbnailUrls"
					@files-selected="emit('files-selected', $event)"
					@delete-image="emit('delete-image', $event)"
				/>
			</UFormField>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import { dir } from '~/utils/constants/dir';
import { parseOptionalCoord } from '~/utils/event-form';
import { EVENT_THUMBNAIL_MAX } from '~/utils/event-thumbnails';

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
	'files-selected': [files: File[]];
	'delete-image': [removed: unknown];
}>();

const { t } = useI18n();
</script>
