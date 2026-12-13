<template>
	<div class="grid min-w-0 items-start gap-6 lg:grid-cols-12">
		<UCard class="min-w-0 lg:col-span-8">
			<form id="sponsor-form" class="space-y-6" @submit.prevent="submit">
				<UAlert v-if="sponsor" variant="soft" :title="t('sponsor.shared')" />

				<div class="grid gap-5 sm:grid-cols-2">
					<UFormField :label="t('sponsor.name')" required>
						<UInput v-model="name" required maxlength="200" class="w-full" :disabled="busy" :placeholder="t('sponsor.namePlaceholder')" />
					</UFormField>
					<UFormField :label="t('sponsor.organizer')">
						<UInput disabled class="w-full" :placeholder="t('sponsor.organizerPlaceholder')" />
					</UFormField>
				</div>

				<div class="grid gap-5 sm:grid-cols-2">
					<UFormField
						v-for="key in mediaKeys"
						:key="key"
						:label="t('sponsor.' + key)"
						:required="key === 'image'"
						:description="key === 'image' ? t('sponsor.size') : ''"
					>
						<ZDropzone
							:key="`${key}-${dropzoneVersions[key]}`"
							:existing-images="existingImages[key]"
							:description="key === 'image' ? t('sponsor.size') : ''"
							:disabled="busy"
							:class="key === 'banner' ? 'aspect-video' : 'aspect-square'"
							@files-selected="(selected: File[], previews: string[]) => selectMedia(key, selected, previews)"
							@delete-image="urls[key] = null"
						/>
						<p v-if="key === 'banner'" class="mt-2 text-xs text-muted">
							{{ t('sponsor.bannerHelp') }}
						</p>
					</UFormField>
				</div>

				<UFormField :label="t('sponsor.website')">
					<UInput v-model="website" type="url" pattern="https?://.+" maxlength="2000" placeholder="https://example.com" class="w-full" :disabled="busy" />
				</UFormField>

				<UFormField :label="t('sponsor.details')">
					<UTextarea v-model="details" :rows="4" maxlength="20000" class="w-full" :disabled="busy" :placeholder="t('sponsor.detailsPlaceholder')" />
				</UFormField>

				<UAlert v-if="failure" :title="failure" color="error" role="alert" variant="solid" />
			</form>
		</UCard>

		<aside class="min-w-0 lg:sticky lg:top-4 lg:col-span-4" aria-labelledby="sponsor-review-title">
			<UCard class="rounded-xl border border-primary/30 shadow-lg">
				<template #header>
					<div class="flex items-center gap-3">
						<UIcon name="i-lucide-circle-check" class="size-8 shrink-0 text-primary" />
						<h2 id="sponsor-review-title" class="text-lg font-semibold">{{ t('sponsor.reviewTitle') }}</h2>
					</div>
				</template>

				<dl class="space-y-4 rounded-xl border border-default/10 bg-elevated/60 p-5 text-sm">
					<div class="space-y-1">
						<dt class="text-xs font-medium text-muted uppercase tracking-wider">{{ t('sponsor.name') }}</dt>
						<dd class="wrap-anywhere font-medium text-foreground">{{ name.trim() || t('common.notSet') }}</dd>
					</div>

					<div v-if="website.trim()" class="space-y-1">
						<dt class="text-xs font-medium text-muted uppercase tracking-wider">{{ t('sponsor.website') }}</dt>
						<dd class="wrap-anywhere font-medium text-foreground">
							<ULink
								raw
								external
								:to="website.trim()"
								target="_blank"
								class="text-primary underline-offset-2 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
							>
								{{ website.trim() }}
							</ULink>
						</dd>
					</div>

					<div v-if="details.trim()" class="space-y-1">
						<dt class="text-xs font-medium text-muted uppercase tracking-wider">{{ t('sponsor.details') }}</dt>
						<dd class="wrap-anywhere whitespace-pre-wrap text-foreground">{{ details.trim() }}</dd>
					</div>
				</dl>

				<dl class="mt-5 space-y-4 rounded-xl border border-default/10 bg-elevated/60 p-5 text-sm">
					<div v-for="key in mediaKeys" :key="key" class="space-y-1">
						<dt class="text-xs font-medium text-muted uppercase tracking-wider">{{ t('sponsor.' + key) }}</dt>
						<dd v-if="previewUrls[key]" class="mt-2 overflow-hidden rounded-lg">
							<ZImage
								:src="previewUrls[key] ?? ''"
								:alt="t('sponsor.' + key)"
								fill
								class="object-cover"
								:class="key === 'banner' ? 'aspect-video' : 'aspect-square'"
							/>
						</dd>
						<dd v-else class="font-medium text-muted">{{ t('common.notSet') }}</dd>
					</div>
				</dl>
			</UCard>
		</aside>
	</div>
</template>

<script setup lang="ts">
import type { EventSponsor } from '~/utils/event-form';
import { uniqueImageFile } from '~/utils/event-thumbnails';
import { dir } from '~/utils/constants/dir';

const { sponsor } = defineProps<{ sponsor?: EventSponsor }>();
const emit = defineEmits<{ saved: [row: EventSponsor] }>();
const { t, failure, busy, run } = useEventBusy();
const { $api } = useNuxtApp();
const toast = useToast();
const name = ref(sponsor?.name ?? '');
const website = ref(sponsor?.website_url ?? '');
const details = ref(sponsor?.details ?? '');
const mediaKeys = ['image', 'banner'] as const;
const files = reactive<{ image?: File; banner?: File }>({});
const urls = reactive({ image: sponsor?.image_url ?? null, banner: sponsor?.banner_url ?? null });
const pendingPreviewUrls = reactive<{ image?: string; banner?: string }>({});
const dropzoneVersions = reactive({ image: 0, banner: 0 });
const existingImages = computed(() => ({
	image: urls.image ? [urls.image] : [],
	banner: urls.banner ? [urls.banner] : [],
}));
const previewUrls = computed(() => ({
	image: pendingPreviewUrls.image || urls.image,
	banner: pendingPreviewUrls.banner || urls.banner,
}));

const canSave = computed(() => !!name.value.trim() && !!(urls.image || files.image));
defineExpose({ busy, canSave });

function selectMedia(key: (typeof mediaKeys)[number], selected: File[], previews: string[]) {
	files[key] = selected[0];
	pendingPreviewUrls[key] = previews[0];
	if (files[key]) urls[key] = null;
}

function submit() {
	return run(async () => {
		if (!canSave.value) return;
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
			pendingPreviewUrls[key] = undefined;
			dropzoneVersions[key]++;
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
