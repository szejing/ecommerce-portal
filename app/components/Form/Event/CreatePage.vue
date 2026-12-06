<template>
	<ZPagePanel id="event-create" :title="t('eventManagement.new')" back-to="/events" grow>
		<div class="container w-full mx-auto">
			<FormEventCreation ref="formRef" />
		</div>
		<template #footer>
			<div class="flex justify-end gap-3 border-t border-default px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
				<UButton to="/events" color="neutral" variant="outline" class="min-h-11">
					{{ t('eventManagement.close') }}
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
useHead({ title: () => t('eventManagement.new') });
const formRef = ref<{ submit: () => void; busy: boolean } | null>(null);
</script>
