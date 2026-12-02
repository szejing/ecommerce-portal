<template>
	<UAlert color="error" variant="soft" icon="i-lucide-circle-alert" :title="t('portalMobile.loadFailed')" :description="message" role="alert">
		<template #actions>
			<UButton color="error" variant="outline" class="min-h-11" :label="t('error.tryAgain')" @click="emit('retry')" />
		</template>
	</UAlert>
</template>

<script setup lang="ts">
defineProps<{ message?: string }>();
const emit = defineEmits<{ retry: [] }>();
const { t } = useI18n();
</script>
