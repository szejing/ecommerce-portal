<template>
	<ZPagePanel id="event-create" :title="t('eventManagement.new')" back-to="/events" grow>
		<div class="container w-full mx-auto">
			<FormEventCreation ref="formRef" v-model:preview-open="previewOpen" />
		</div>
		<template #footer>
			<div class="flex flex-wrap justify-end gap-2 border-t border-default px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
				<UButton to="/events" color="neutral" variant="outline" class="min-h-11">
					{{ t('eventManagement.close') }}
				</UButton>
				<UButton
					icon="i-lucide-eye"
					color="neutral"
					variant="outline"
					class="min-h-11 justify-center"
					:aria-label="t('eventManagement.storefrontPreview')"
					@click="previewOpen = true"
				>
					<span class="hidden sm:inline">{{ t('eventManagement.storefrontPreview') }}</span>
					<span class="sm:hidden">{{ t('eventManagement.preview') }}</span>
				</UButton>
				<UButton :loading="formRef?.busy" icon="i-lucide-check" class="min-h-11 justify-center max-sm:flex-1" @click="formRef?.submit()">
					{{ t('eventManagement.save') }}
				</UButton>
			</div>
		</template>
	</ZPagePanel>
</template>

<script setup lang="ts">
const { t } = useI18n();
const previewOpen = ref(false);
useHead({ title: () => t('eventManagement.new') });
const formRef = ref<{ submit: () => void; busy: boolean } | null>(null);
</script>
