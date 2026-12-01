<template>
	<UModal
		:title="t(`categoryManagement.deleteWarnings.${warning.id}.title`, { category: categoryName })"
		:close="{ onClick: () => emit('close', false) }"
	>
		<template #body>
			<p>{{ t(`categoryManagement.deleteWarnings.${warning.id}.message`, { count: warning.count ?? 0 }) }}</p>
			<ul v-if="warning.items?.length" class="mt-3 max-h-44 list-disc space-y-1 overflow-y-auto pl-5 text-sm">
				<li v-for="item in warning.items" :key="item.code">
					{{ item.description ? `${item.description} (${item.code})` : item.code }}
				</li>
			</ul>
		</template>
		<template #footer>
			<div class="flex w-full justify-between gap-3">
				<UButton color="neutral" variant="outline" @click="emit('close', false)">{{ t('common.cancel') }}</UButton>
				<UButton :color="isLast ? 'error' : 'primary'" @click="emit('close', true)">
					{{ t(isLast ? 'common.delete' : 'categoryManagement.continue') }}
				</UButton>
			</div>
		</template>
	</UModal>
</template>

<script setup lang="ts">
import type { CategoryDeleteWarning } from '~/repository/modules/product-category/models/response/delete-product-category.resp';

defineProps<{
	categoryName: string;
	warning: CategoryDeleteWarning;
	isLast: boolean;
}>();

const emit = defineEmits<{ close: [accepted: boolean] }>();
const { t } = useI18n();
</script>
