<template>
	<USelectMenu
		v-model="tax"
		v-model:search-term="searchTerm"
		:items="items"
		:search-input="{
			placeholder: 'Search tax…',
			icon: 'i-lucide-search',
		}"
		size="md"
		label-key="code"
		description-key="description"
		:placeholder="t('components.selectMenu.selectTax')"
	>
	</USelectMenu>
</template>

<script lang="ts" setup>
import type { Tax } from '~/utils/types/tax';

const { t } = useI18n();

const searchTerm = ref('');
type TaxOption = Pick<Tax, 'code' | 'description'>;
const items = ref<TaxOption[]>([]);

const props = defineProps<{ tax: TaxOption | string | undefined }>();

const emit = defineEmits(['update:tax']);

onMounted(async () => {
	const { $api } = useNuxtApp();
	const { options } = await $api.tax.getOptions();
	items.value = options;
});

const tax = computed({
	get() {
		if (typeof props.tax === 'string') {
			return items.value.find((tax) => tax.code === props.tax);
		}

		return props.tax ?? undefined;
	},
	set(value) {
		emit('update:tax', value);
	},
});

</script>

<style scoped></style>
