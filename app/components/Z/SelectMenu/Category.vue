<template>
	<USelectMenu
		v-model="parent"
		:items="items"
		:loading="categoryStore.loading"
		:search-input="{ placeholder: t('components.filter.searchCategories') }"
		by="code"
	/>
</template>

<script setup lang="ts">
import type { CategoryInput } from '~/utils/types/category';

const props = defineProps<{
	category?: CategoryInput | null;
	editedCode?: string;
}>();

const emit = defineEmits<{
	'update:category': [value: CategoryInput | null];
}>();

const { t } = useI18n();
const categoryStore = useProductCategoryStore();
const items = computed(() => [
	{ code: null, label: t('categoryManagement.noParent') },
	...categoryStore.getParentCategoryOptions(props.editedCode),
]);

const parent = computed({
	get: () => items.value.find(item => item.code === (props.category?.code ?? null))
		?? { code: props.category?.code ?? null, label: props.category?.code ?? t('categoryManagement.noParent') },
	set: (value) => {
		emit('update:category', value?.code ? { code: value.code } : null);
	},
});
</script>
