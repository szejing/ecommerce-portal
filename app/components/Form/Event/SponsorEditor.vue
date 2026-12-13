<template>
	<UModal :open="true" :dismissible="!busy" :title="t(sponsor ? 'sponsor.edit' : 'sponsor.new')" :ui="{ content: 'sm:max-w-2xl' }" @update:open="!$event && emit('close')">
		<template #body>
			<form id="sponsor-form" class="space-y-5" @submit.prevent="submit">
				<UAlert v-if="sponsor" variant="soft" :title="t('sponsor.shared')" />
				<div class="grid gap-4 sm:grid-cols-2">
					<UFormField :label="t('sponsor.name')" required>
						<UInput v-model="name" required maxlength="200" class="w-full" :disabled="busy" />
					</UFormField>
					<UFormField :label="t('sponsor.organizer')">
						<UInput disabled class="w-full" />
					</UFormField>
				</div>
				<div class="grid gap-4 sm:grid-cols-2">
					<UFormField v-for="key in mediaKeys" :key="key" :label="t('sponsor.' + key)" :required="key === 'image'" :help="key === 'image' ? t('sponsor.size') : undefined">
						<div v-if="urls[key] && !files[key]" class="space-y-2">
							<ZImage :src="urls[key]" :width="192" :height="96" />
							<UButton type="button" color="neutral" variant="outline" :disabled="busy" @click="urls[key] = null">{{ t(key === 'image' ? 'sponsor.replace' : 'sponsor.remove') }}</UButton>
						</div>
						<UFileUpload v-else v-model="files[key]" accept="image/*,.heic,.heif" class="min-h-32" :label="t('sponsor.upload')" :disabled="busy" />
					</UFormField>
				</div>
				<UFormField :label="t('sponsor.website')">
					<UInput v-model="website" type="url" pattern="https?://.+" maxlength="2000" placeholder="https://example.com" class="w-full" :disabled="busy" />
				</UFormField>
				<UFormField :label="t('sponsor.details')">
					<UTextarea v-model="details" :rows="4" maxlength="20000" class="w-full" :disabled="busy" />
				</UFormField>
				<UAlert v-if="failure" :title="failure" color="error" role="alert" />
			</form>
		</template>
		<template #footer>
			<UButton color="neutral" variant="outline" :disabled="busy" @click="emit('close')">{{ t('eventManagement.close') }}</UButton>
			<UButton type="submit" form="sponsor-form" :loading="busy" :disabled="!name.trim() || !(urls.image || files.image)">{{ t('sponsor.save') }}</UButton>
		</template>
	</UModal>
</template>

<script setup lang="ts">
import type { EventSponsor } from '~/utils/event-form';
import { uniqueImageFile } from '~/utils/event-thumbnails';
import { dir } from '~/utils/constants/dir';

const { sponsor } = defineProps<{ sponsor?: EventSponsor }>();
const emit = defineEmits<{ close: []; saved: [row: EventSponsor] }>();
const { t, failure, busy, run } = useEventBusy();
const { $api } = useNuxtApp();
const toast = useToast();
const name = ref(sponsor?.name ?? '');
const website = ref(sponsor?.website_url ?? '');
const details = ref(sponsor?.details ?? '');
const mediaKeys = ['image', 'banner'] as const;
const files = reactive<{ image?: File; banner?: File }>({});
const urls = reactive({ image: sponsor?.image_url ?? null, banner: sponsor?.banner_url ?? null });

function submit() {
	return run(async () => {
		if (!name.value.trim() || !(urls.image || files.image)) return;
		for (const key of mediaKeys) {
			const file = files[key];
			if (!file) continue;
			const { image } = await $api.image.upload(uniqueImageFile(file), `${dir.events}/sponsors`);
			if (!image?.url) {
				failure.value = t('eventManagement.imageUploadFailed');
				return;
			}
			urls[key] = image.url;
			files[key] = undefined;
		}
		const api = '/merchant/events/sponsors';
		const row = await $fetch<EventSponsor>(sponsor ? `${api}/${sponsor.id}` : api, {
			method: sponsor ? 'PUT' : 'POST',
			body: { name: name.value.trim(), website_url: website.value.trim() || null, details: details.value, image_url: urls.image, banner_url: urls.banner },
		});
		toast.add({ title: t('sponsor.saved'), color: 'primary' });
		emit('saved', row);
	});
}
</script>
