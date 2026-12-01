<template>
	<UModal
		:title="t(finalAction === 'common.delete' ? 'catalogDeletion.title' : 'catalogDeletion.variantRemovalTitle', { name })"
		:close="{ onClick: () => settle(false) }"
		@update:open="onOpenChange"
	>
		<template #body>
			<p>{{ warningMessage }}</p>
			<ul v-if="warning.items?.length" class="mt-3 max-h-44 list-disc space-y-1 overflow-y-auto pl-5 text-sm">
				<li v-for="item in warning.items" :key="item.code">
					{{ item.description ? `${item.description} (${item.code})` : item.code }}
				</li>
			</ul>
		</template>
		<template #footer>
			<div class="flex w-full justify-between gap-3">
				<UButton color="neutral" variant="outline" class="min-h-11 min-w-11 justify-center" @click="settle(false)">{{ t('common.cancel') }}</UButton>
				<UButton :color="isLast ? 'error' : 'primary'" class="min-h-11 min-w-11 justify-center" @click="settle(true)">
					{{ t(isLast ? finalAction : 'catalogDeletion.continue') }}
				</UButton>
			</div>
		</template>
	</UModal>
</template>

<script setup lang="ts">
import type { CatalogDeleteWarning } from '~/repository/base/catalog-deletion';

const props = defineProps<{
	name: string;
	warning: CatalogDeleteWarning;
	isLast: boolean;
	finalAction: 'common.delete' | 'catalogDeletion.saveAndRemoveVariants';
}>();

const emit = defineEmits<{ close: [accepted: boolean] }>();
const { t, te } = useI18n();

const warningMessage = computed(() => {
	const key = `catalogDeletion.warnings.${props.warning.id}`;
	return te(key) ? t(key, { count: props.warning.count ?? 0 }) : props.warning.message;
});

let settled = false;
const settle = (accepted: boolean) => {
	if (settled) return;
	settled = true;
	emit('close', accepted);
};
const onOpenChange = (open: boolean) => {
	if (!open) settle(false);
};
</script>
