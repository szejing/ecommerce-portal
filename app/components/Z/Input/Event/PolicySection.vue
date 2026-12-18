<template>
	<UCard class="@container">
		<template #header>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div class="flex min-w-0 flex-1 basis-60 items-start gap-3">
					<span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
						<UIcon name="i-lucide-file-text" class="size-5" aria-hidden="true" />
					</span>
					<div>
						<h2 class="font-semibold text-highlighted">{{ t('eventManagement.policy') }}</h2>
						<p class="mt-1 text-sm text-toned">{{ t('eventManagement.policyHelp') }}</p>
					</div>
				</div>
				<UButton v-if="policyUrl" type="button" variant="soft" icon="i-lucide-eye" class="min-h-11" @click="preview = 'current'">
					{{ t('eventManagement.viewPolicy') }}
				</UButton>
			</div>
		</template>

		<template v-if="!cancelled">
			<div class="flex flex-col gap-3 rounded-lg border border-dashed border-accented bg-elevated/30 p-4 @lg:flex-row @lg:items-center">
				<div class="min-w-0 flex-1" role="status">
					<p class="wrap-anywhere font-medium text-highlighted">{{ file?.name || t('eventManagement.uploadPdf') }}</p>
					<p id="policy-pdf-limit" class="mt-1 text-sm text-toned">
						<span v-if="file">{{ Math.ceil(file.size / 1024).toLocaleString(locale) }} KB · </span>{{ t('eventManagement.pdfLimit') }}
					</p>
				</div>
				<div class="flex flex-wrap items-center gap-2">
					<input
						ref="picker"
						type="file"
						hidden
						accept="application/pdf,.pdf"
						:disabled="busy"
						@change="selectFile"
					/>
					<UButton
						type="button"
						color="neutral"
						variant="outline"
						icon="i-lucide-folder-open"
						class="min-h-11"
						:disabled="busy"
						:aria-describedby="error ? 'policy-pdf-limit policy-pdf-error' : 'policy-pdf-limit'"
						@click="picker?.click()"
					>
						{{ t(file ? 'eventManagement.changePdf' : 'eventManagement.choosePdf') }}
					</UButton>
					<UButton
						v-if="file"
						type="button"
						color="neutral"
						variant="ghost"
						icon="i-lucide-x"
						class="size-11 justify-center"
						:aria-label="t('eventManagement.clearPdf')"
						:disabled="busy"
						@click="file = undefined"
					/>
				</div>
			</div>
			<p v-if="error" id="policy-pdf-error" role="alert" class="mt-2 text-sm text-error">{{ t(error) }}</p>
			<div v-if="file" class="mt-4 flex flex-wrap justify-end gap-2">
				<UButton type="button" variant="outline" color="neutral" icon="i-lucide-eye" class="min-h-11" @click="preview = 'selected'">
					{{ t('eventManagement.previewPdf') }}
				</UButton>
				<UButton type="button" icon="i-lucide-upload" class="min-h-11" :loading="busy" @click="emit('upload')">
					{{ t(policyUrl ? 'eventManagement.replacePolicy' : 'eventManagement.uploadPolicy') }}
				</UButton>
			</div>
		</template>
		<p v-else-if="!policyUrl" class="text-sm text-toned">{{ t('eventManagement.noPolicy') }}</p>
	</UCard>
	<UModal
		:open="!!preview"
		:title="previewTitle"
		:ui="{ content: 'w-[96vw] max-w-5xl', body: 'p-0 sm:p-0', title: 'wrap-anywhere' }"
		@update:open="preview = undefined"
	>
		<template #body>
			<iframe v-if="previewSrc" :src="previewSrc" :title="previewTitle" class="block h-[75dvh] w-full border-0" />
		</template>
	</UModal>
</template>

<script setup lang="ts">
const props = defineProps<{
	policyUrl: string | null;
	cancelled: boolean;
	busy: boolean;
}>();

const file = defineModel<File>('file');
const emit = defineEmits<{ upload: [] }>();
const { t, locale } = useI18n();
const picker = ref<HTMLInputElement>();
const error = ref('');
const previewUrl = ref<string>();
const preview = ref<'current' | 'selected'>();
const previewTitle = computed(() => preview.value === 'selected' ? file.value?.name : t('eventManagement.viewPolicy'));
const previewSrc = computed(() => preview.value === 'selected' ? previewUrl.value : props.policyUrl);

function selectFile(event: Event) {
	const input = event.target as HTMLInputElement;
	const selected = input.files?.[0];
	if (!selected) return;
	input.value = '';
	error.value = '';
	if (!/\.pdf$/i.test(selected.name) || (selected.type && selected.type !== 'application/pdf')) {
		error.value = 'eventManagement.invalidPdf';
	} else if (selected.size > 5 * 1024 * 1024) {
		error.value = 'eventManagement.policyTooLarge';
	}
	file.value = error.value ? undefined : selected;
}

watch(file, (selected, _, onCleanup) => {
	previewUrl.value = undefined;
	if (!selected) return;
	const url = URL.createObjectURL(selected.slice(0, selected.size, 'application/pdf'));
	previewUrl.value = url;
	onCleanup(() => URL.revokeObjectURL(url));
}, { immediate: true });
</script>
