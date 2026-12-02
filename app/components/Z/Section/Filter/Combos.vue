<template>
	<div class="flex w-full min-w-0 flex-col gap-2">
		<div class="flex w-full min-w-0 flex-wrap items-end gap-2">
			<div class="flex min-w-0 flex-1 lg:min-w-48 lg:basis-64 flex-col gap-1.5">
				<label class="text-xs font-medium text-gray-700 max-lg:sr-only dark:text-gray-300">{{ t('components.filter.searchLabel') }}</label>
				<UInput
					:model-value="combo_filters.query"
					type="search"
					:aria-label="t('components.filter.searchLabel')"
					:placeholder="t('components.filter.searchCombo')"
					:icon="ICONS.SEARCH_ROUNDED"
					@update:model-value="productStore.setComboSearch"
				/>
			</div>

			<div class="hidden w-44 shrink-0 flex-col gap-1.5 lg:flex">
				<label class="text-xs font-medium text-gray-700 dark:text-gray-300">{{ t('components.filter.status') }}</label>
				<ZSelectMenuProductStatus :status="combo_filters.status" @update:status="productStore.setComboStatus" />
			</div>

			<div class="lg:hidden">
				<ZListingFilterDrawer v-model:open="filtersOpen" :count="combo_filters.status ? 1 : 0" :loading="is_loading" @clear="draftStatus = undefined" @apply="applyFilters">
					<UFormField :label="t('components.filter.status')">
						<ZSelectMenuProductStatus v-model:status="draftStatus" :empty-label="t('components.filter.allStatus')" class="min-h-11 w-full" />
					</UFormField>
				</ZListingFilterDrawer>
			</div>

			<div class="hidden shrink-0 items-end gap-2 lg:flex">
				<div class="flex gap-2">
					<UButton variant="outline" color="neutral" :disabled="is_loading" @click="productStore.clearComboFilters">
						<UIcon name="i-heroicons-arrow-path" class="w-4 h-4" />
						{{ t('components.filter.clear') }}
					</UButton>
					<UButton color="primary" :disabled="is_loading" :loading="is_loading" @click="productStore.refreshComboListing">
						<UIcon :name="ICONS.SEARCH_ROUNDED" class="w-4 h-4" />
						{{ t('components.filter.search') }}
					</UButton>
				</div>
			</div>
		</div>

		<div v-if="hasActiveFilters" class="hidden flex-wrap items-center gap-2 lg:flex">
			<span class="text-xs text-gray-600 dark:text-gray-400">{{ t('components.filter.activeFilters') }}</span>
			<UBadge v-if="combo_filters.query" color="info" variant="subtle" size="sm" @click="productStore.setComboSearch('')">
				{{ t('components.filter.search') }}: {{ combo_filters.query }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
			<UBadge v-if="combo_filters.status" color="success" variant="subtle" size="sm" @click="productStore.setComboStatus(undefined)">
				{{ t('components.filter.status') }}: {{ capitalizeFirstLetter(combo_filters.status) }}
				<UIcon name="i-heroicons-x-mark" class="w-3 h-3 ml-1 cursor-pointer" />
			</UBadge>
		</div>
	</div>
</template>

<script lang="ts" setup>
import { ICONS } from '~/utils/icons';
import { capitalizeFirstLetter } from '~/utils/utils';

const { t } = useI18n();

const productStore = useProductStore();
const { combo_filters, combo_loading } = storeToRefs(productStore);

const filtersOpen = ref(false);
const draftStatus = ref(combo_filters.value.status);
watch(filtersOpen, (open) => {
	if (open) draftStatus.value = combo_filters.value.status;
});
function applyFilters() {
	filtersOpen.value = false;
	void productStore.setComboStatus(draftStatus.value);
}
const is_loading = computed(() => combo_loading.value);

const hasActiveFilters = computed(() => {
	return combo_filters.value.query || combo_filters.value.status;
});
</script>

<style scoped></style>
