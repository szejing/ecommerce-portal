<template>
	<div class="space-y-2">
		<UFormField :label="label(kind === 'affiliate' ? 'affiliate' : 'eventLabel')">
			<USelect
				:model-value="selected || '__all'"
				:items="items"
				:loading="loading"
				class="w-full min-h-11"
				@update:model-value="selected = $event === '__all' ? '' : $event"
			/>
		</UFormField>
		<UInput v-model="search" type="search" :aria-label="searchLabel" :placeholder="searchLabel" maxlength="100" class="w-full" :ui="{ base: 'min-h-11' }" @keydown.enter.prevent />
		<div v-if="error" class="flex items-center gap-2 text-sm text-error" role="alert">
			{{ label('optionsFailed') }}
			<UButton color="neutral" variant="outline" class="min-h-11" :label="label('retry')" @click="load(page)" />
		</div>
		<div v-else-if="page > 1 || hasMore" class="flex gap-2">
			<UButton color="neutral" variant="outline" class="min-h-11" :disabled="loading || page === 1" :label="label('previous')" @click="load(page - 1)" />
			<UButton color="neutral" variant="outline" class="min-h-11" :disabled="loading || !hasMore" :label="label('next')" @click="load(page + 1)" />
		</div>
	</div>
</template>

<script setup lang="ts">
import { watchDebounced } from '@vueuse/core';
import type { CommissionOptionKind } from '~/repository/modules/affiliate/request/commission-report.req';

const props = defineProps<{ kind: CommissionOptionKind }>();
// Empty string represents the unfiltered scope.
const selected = defineModel<string>({ required: true });
const { $api } = useNuxtApp();
const { label } = useCommissionDisplay();
type Option = { value: string; label: string };
const options = ref<Option[]>([]);
const retained = ref<Option>();
const search = ref('');
const page = ref(1);
const hasMore = ref(false);
const loading = ref(false);
const error = ref(false);
const searchLabel = computed(() => label(props.kind === 'affiliate' ? 'searchAffiliate' : 'searchEvent'));
const items = computed(() => [
	{ value: '__all', label: label(props.kind === 'affiliate' ? 'allAffiliates' : 'allEvents') },
	...(selected.value && !options.value.some(item => item.value === selected.value)
		? [retained.value?.value === selected.value ? retained.value : { value: selected.value, label: selected.value }]
		: []),
	...options.value,
]);
let version = 0;
let active = true;

async function load(nextPage: number) {
	const request = ++version;
	const query = { kind: props.kind, search: search.value.trim(), page: nextPage };
	page.value = nextPage;
	loading.value = true;
	error.value = false;
	try {
		const response = await $api.affiliate.getCommissionOptions(query);
		if (!active || request !== version) return;
		const result = response.items.map(row => ({ value: row.id, label: row.label }));
		options.value = result;
		retained.value = result.find(row => row.value === selected.value) ?? retained.value;
		hasMore.value = response.has_more;
	} catch {
		if (active && request === version) error.value = true;
	} finally {
		if (active && request === version) loading.value = false;
	}
}

watch(selected, (id) => {
	retained.value = options.value.find(row => row.value === id);
});
watch(search, () => {
	version++;
	options.value = [];
	page.value = 1;
	hasMore.value = false;
	loading.value = true;
	error.value = false;
}, { flush: 'sync' });
watchDebounced(search, () => load(1), { debounce: 250 });
onMounted(() => load(1));
onBeforeUnmount(() => {
	active = false;
});
</script>
