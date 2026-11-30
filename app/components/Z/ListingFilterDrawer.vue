<template>
	<UDrawer v-model:open="open" :title="t('portalMobile.filters')" :close="{ class: 'min-h-11 min-w-11 justify-center' }">
		<UButton color="neutral" variant="outline" icon="i-lucide-filter" :label="label" class="min-h-11 shrink-0" />
		<template #body>
			<div class="space-y-4">
				<slot />
			</div>
		</template>
		<template #footer>
			<div class="grid w-full grid-cols-2 gap-2 pb-[env(safe-area-inset-bottom)]">
				<UButton color="neutral" variant="outline" class="min-h-11 justify-center" :label="t('components.filter.clear')" @click="emit('clear')" />
				<UButton class="min-h-11 justify-center" :label="applyLabel || t('common.apply')" :disabled="loading" @click="emit('apply')" />
			</div>
		</template>
	</UDrawer>
</template>

<script setup lang="ts">
const props = defineProps<{ count?: number; loading?: boolean; applyLabel?: string }>();
const emit = defineEmits<{ clear: []; apply: [] }>();
const open = defineModel<boolean>('open', { default: false });
const { t } = useI18n();
const label = computed(() => props.count
	? t('productMobileListing.filtersCount', { count: props.count })
	: t('portalMobile.filters'));
</script>
