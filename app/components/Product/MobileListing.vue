<template>
	<div class="space-y-2">
		<div ref="searchBar" class="flex items-center gap-2">
			<UInput
				:model-value="filters.query"
				type="search"
				:icon="ICONS.SEARCH_ROUNDED"
				:aria-label="t('productMobileListing.search')"
				:placeholder="t('productMobileListing.search')"
				class="min-w-0 flex-1"
				:ui="{ base: 'min-h-11 text-base' }"
				@update:model-value="productStore.setSearch"
			/>
			<ZListingFilterDrawer v-model:open="filtersOpen" :count="filterCount" :loading="busy" @clear="resetDraft" @apply="applyFilters">
				<UFormField :label="t('components.filter.status')">
					<USelect v-model="draftStatus" :items="statusOptions" class="w-full min-h-11" />
				</UFormField>
				<UFormField :label="t('productMobileListing.sort')">
					<USelect v-model="draftSort" :items="sortOptions" class="w-full min-h-11" />
				</UFormField>
			</ZListingFilterDrawer>
		</div>

		<div v-if="typeOptions.length" class="flex flex-wrap gap-1" role="group" :aria-label="t('components.filter.productType')">
			<UButton
				v-for="item in typeOptions"
				:key="item.value"
				:label="item.label"
				:color="selectedType === item.value ? 'primary' : 'neutral'"
				:variant="selectedType === item.value ? 'soft' : 'ghost'"
				:aria-pressed="selectedType === item.value"
				class="min-h-11 min-w-11 px-2.5"
				@click="$emit('update:selectedType', item.value)"
			/>
		</div>

		<ZListingActions
			:summary="busy ? t('common.loading') : !listFailure && total_products ? t('pages.showingProducts', { ...pageRange, total: total_products }) : undefined"
			:page-size="filters.page_size"
			:loading="busy"
			:export-enabled="exportEnabled"
			:exporting="exporting"
			:export-hint="exportEnabled && (filters.query || filters.status || selectedType !== 'all') ? t('portalMobile.catalogueExportScope') : undefined"
			@update:page-size="productStore.setPageSize"
			@export="$emit('export')"
		>
			<template v-if="$slots.more" #more>
				<slot name="more" />
			</template>
		</ZListingActions>

		<section :aria-label="t('productMobileListing.results')" :aria-busy="busy">
			<div v-if="busy" class="divide-y divide-default" role="status">
				<span class="sr-only">{{ t('common.loading') }}</span>
				<div v-for="index in 5" :key="index" class="flex items-center gap-3 py-3" aria-hidden="true">
					<USkeleton class="size-10 shrink-0 rounded-md" />
					<div class="flex-1 space-y-2">
						<USkeleton class="h-4 w-2/3" />
						<USkeleton class="h-3 w-1/3" />
					</div>
				</div>
			</div>
			<ZListingError v-else-if="listFailure" :message="listFailure.message" @retry="productStore.refreshListing" />
			<div v-else-if="!rows.length" class="space-y-1 py-6">
				<p>{{ t(filters.query || filters.status || selectedType !== 'all' ? 'portalMobile.noMatches' : 'pages.noProductsFound') }}</p>
			</div>
			<ul v-else class="divide-y divide-default border-y border-default">
				<li v-for="{ product, sku, type } in rows" :key="product.code">
					<NuxtLink
						:to="productDetailPath(product)"
						class="flex min-h-16 items-center gap-2.5 rounded-sm px-1 py-2.5 hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]"
					>
						<ZImage :src="product.thumbnail?.url || ''" :width="40" :height="40" />
						<span class="min-w-0 flex-1 wrap-anywhere">
							<span class="block text-sm font-semibold text-highlighted">{{ product.name || product.code }}</span>
							<span v-if="product.code || type" class="block text-xs text-muted">
								{{ [product.code, type].filter(Boolean).join(' · ') }}
							</span>
							<span v-if="sku" class="block text-xs font-medium text-primary">{{ sku }}</span>
						</span>
						<span class="flex shrink-0 flex-col items-end gap-1">
							<UBadge v-if="product.status" :color="getProductStatusColor(product.status)" variant="subtle" size="sm">
								{{ statusOptions.find(({ value }) => value === product.status)?.label ?? t('options.' + product.status, product.status) }}
							</UBadge>
							<UBadge v-if="product.is_active === false" color="neutral" variant="subtle" size="sm">{{ t('common.inactive') }}</UBadge>
						</span>
						<UIcon :name="ICONS.CHEVRON_RIGHT" class="size-4 shrink-0 text-muted" aria-hidden="true" />
					</NuxtLink>
				</li>
			</ul>
			<div v-if="!busy && !listFailure && (total_products > 0 || filters.current_page > 1)" class="mt-3">
				<ZPagination :page="filters.current_page" :items-per-page="filters.page_size" :total="total_products" @update:page="changePage" />
			</div>
		</section>
	</div>
</template>

<script lang="ts" setup>
import type { ProductStatus } from 'yeppi-common';
import { ICONS } from '~/utils/icons';
import { listingRange } from '~/utils/listing-range';
import { getProductStatusColor, getProductStatusOptions } from '~/utils/options';
import { productDetailPath } from '~/utils/product-route';
import { productTypeFilterLabel } from '~/utils/product-type-label';
import type { ProductListingSort } from '~/stores/Product/Product';

const props = defineProps<{
	initialize: boolean;
	exportEnabled?: boolean;
	exporting?: boolean;
	typeOptions: { label: string; value: string }[];
	selectedType: string;
}>();
defineEmits<{ export: []; 'update:selectedType': [value: string] }>();

const { t } = useI18n();
const productStore = useProductStore();
const { products, filters, total_products, loading, listFailure } = storeToRefs(productStore);
const searchBar = useTemplateRef('searchBar');
const filtersOpen = ref(false);
const draftStatus = ref<ProductStatus | 'all'>('all');
const draftSort = ref<ProductListingSort>('recent');
const statusOptions = computed(() => [{ label: t('components.filter.allStatus'), value: 'all' as const }, ...getProductStatusOptions(t)]);
const sortOptions = computed(() => [
	{ label: t('productMobileListing.recent'), value: 'recent' as const },
	{ label: t('productMobileListing.name'), value: 'name' as const },
]);

const busy = computed(() => props.initialize || loading.value);
const pageRange = computed(() => listingRange(filters.value.current_page, filters.value.page_size, total_products.value));
const filterCount = computed(() => Number(Boolean(filters.value.status)) + Number(filters.value.sort !== 'recent'));

const rows = computed(() => {
	const term = filters.value.query.trim().toLowerCase();
	return products.value.map(product => {
		const skus = [...new Set([product.sku, ...(product.variants ?? []).map(variant => variant.sku)].flatMap(sku => sku?.trim() || []))];
		const matches = term ? skus.filter(sku => sku.toLowerCase().includes(term)) : [];
		const singleSku = matches.find(sku => sku.toLowerCase() === term)
			?? (matches.length === 1 ? matches[0] : undefined)
			?? (skus.length === 1 ? skus[0] : undefined);
		let sku = '';
		if (singleSku) {
			sku = t('productMobileListing.sku', { sku: singleSku });
		} else if (matches.length > 1) {
			sku = t('productMobileListing.matchingSkus', { count: matches.length });
		} else if (skus.length > 1) {
			sku = t('productMobileListing.skus', { count: skus.length });
		}
		return {
			product,
			sku,
			type: props.selectedType === 'all' && product.type ? productTypeFilterLabel(product.type, t) : '',
		};
	});
});

watch(filtersOpen, (open) => {
	if (!open) return;
	draftStatus.value = filters.value.status ?? 'all';
	draftSort.value = filters.value.sort;
});

function resetDraft() {
	draftStatus.value = 'all';
	draftSort.value = 'recent';
}

function applyFilters() {
	filtersOpen.value = false;
	void productStore.applyListingOptions(draftStatus.value === 'all' ? undefined : draftStatus.value, draftSort.value);
}

function changePage(page: number) {
	void productStore.setPage(page);
	searchBar.value?.scrollIntoView({ block: 'start' });
}
</script>
