<template>
	<UModal
		:title="t('eventManagement.addons.addItem')"
		:description="t('eventManagement.addons.pickerDescription')"
		:close="{ onClick: () => settle(undefined) }"
		:ui="{ content: 'w-full sm:max-w-2xl md:max-w-3xl', footer: 'max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]' }"
		@update:open="onOpenChange"
	>
		<template #body>
			<div class="space-y-4">
				<div class="flex flex-col gap-3 sm:flex-row">
					<UFormField :label="t('eventManagement.addons.searchProducts')" class="min-w-0 flex-1">
						<UInput v-model="search" type="search" icon="i-lucide-search" class="w-full" :ui="{ base: 'min-h-11 text-base sm:text-sm' }" />
					</UFormField>
					<UFormField :label="t('combo.category')" class="sm:w-44">
						<USelect v-model="category" :items="categoryItems" class="min-h-11 w-full" />
					</UFormField>
				</div>
				<UAlert v-if="error" color="error" :title="error" role="alert">
					<template #actions>
						<UButton type="button" variant="soft" class="min-h-11" @click="loadCatalog">{{ t('eventManagement.retry') }}</UButton>
					</template>
				</UAlert>
				<UTable
					v-else
					v-model:row-selection="rowSelection"
					:data="loading ? [] : choices"
					:columns="columns"
					:get-row-id="rowId"
					:loading="loading"
					:empty="t('eventManagement.addons.noEligibleProducts')"
					sticky
					class="max-h-[min(42dvh,22rem)] overflow-auto overscroll-contain rounded-lg border border-default"
					:ui="{ th: 'px-3 py-2 first:w-11', td: 'px-3 py-2 whitespace-normal', tr: 'data-[selected=true]:bg-primary/10' }"
					@select="(_event, row) => row.toggleSelected()"
				>
					<template #select-header="{ table }">
						<UCheckbox
							:model-value="table.getIsSomePageRowsSelected() ? 'indeterminate' : table.getIsAllPageRowsSelected()"
							:aria-label="t('eventManagement.addons.selectPage')"
							:disabled="loading || !choices.length"
							@update:model-value="table.toggleAllPageRowsSelected(!!$event)"
						/>
					</template>
					<template #select-cell="{ row }">
						<UCheckbox
							:model-value="row.getIsSelected()"
							:aria-label="row.original.name || row.original.code"
							@update:model-value="row.toggleSelected(!!$event)"
						/>
					</template>
					<template #item-cell="{ row: { original: product } }">
						<div class="flex min-h-10 items-center gap-3">
							<ZImage :src="product.thumbnail?.url || ''" :width="36" :height="36" />
							<div class="min-w-0 wrap-anywhere">
								<p class="text-sm font-semibold text-highlighted">{{ product.name || product.code }}</p>
								<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
									<span v-if="product.name" class="min-w-0 text-xs text-muted">{{ product.code }}</span>
									<UBadge v-if="product.composition === 'fixed_combo'" size="xs" variant="soft" color="info">{{ t('eventManagement.addons.comboBadge') }}</UBadge>
								</div>
							</div>
						</div>
					</template>
					<template #loading>
						<ZLoading />
					</template>
				</UTable>
				<div v-if="total > 0" class="flex justify-end">
					<ZPagination v-model:page="page" :items-per-page="PAGE_SIZE" :total="total" />
				</div>
			</div>
		</template>
		<template #footer>
			<div class="flex w-full flex-wrap items-center justify-between gap-3">
				<span role="status" aria-atomic="true" class="text-sm font-medium text-muted tabular-nums">
					{{ t('eventManagement.addons.selectedCount', { count: selected.length }) }}
				</span>
				<UButton
					type="button"
					class="min-h-11"
					:label="t('eventManagement.addons.addItem')"
					icon="i-lucide-plus"
					:disabled="loading || !selected.length"
					@click="confirmAdd"
				/>
			</div>
		</template>
	</UModal>
</template>

<script setup lang="ts">
import { useAuthStore } from '~/stores/Auth/Auth';
import type { TableColumn } from '@nuxt/ui';
import { isEligibleEventAddonProduct, pageEligibleEventAddons } from '~/utils/event-form';
import type { BaseODataResp } from '~/repository/base/base.resp';
import type { Product } from '~/utils/types/product';

const PAGE_SIZE = 25;
const FETCH_SIZE = 100;
const CATALOG_CAP = 500;

const props = defineProps<{
	excludeProductCodes?: string[];
}>();

const emit = defineEmits<{
	close: [products: Product[] | undefined];
}>();

const { t } = useI18n();
const { $api } = useNuxtApp();
const auth = useAuthStore();

const search = ref('');
const category = ref('all');
const page = ref(1);
const catalog = ref<Product[]>([]);
const seen = reactive(new Map<string, Product>());
const rowSelection = ref<Record<string, boolean>>({});
const loading = ref(false);
const error = ref('');
let generation = 0;
let settled = false;
let searchTimer: ReturnType<typeof setTimeout> | undefined;

const excludedSet = computed(() => new Set(props.excludeProductCodes?.map(code => code.toUpperCase())));

const columns = computed<TableColumn<Product>[]>(() => [
	{ id: 'select' },
	{ id: 'item', header: t('combo.item') },
]);

const rowId = (product: Product) => `product:${product.code?.toUpperCase()}`;
const selected = computed(() => Object.keys(rowSelection.value).flatMap((id) => {
	const product = seen.get(id);
	return rowSelection.value[id] && product && isEligibleEventAddonProduct(product, excludedSet.value) ? [product] : [];
}));

const categoryItems = computed(() => [
	{ label: t('combo.allCategories'), value: 'all' },
	...Array.from(
		new Map(
			[...seen.values()]
				.flatMap((p) => p.categories ?? [])
				.filter((c) => !!c.code)
				.map((c) => [c.code, { label: c.description ?? c.code ?? '', value: c.code ?? '' }]),
		).values(),
	),
]);

const paged = computed(() =>
	pageEligibleEventAddons(catalog.value, excludedSet.value, page.value, PAGE_SIZE),
);
const choices = computed(() => paged.value.items);
const total = computed(() => paged.value.total);

function settle(products: Product[] | undefined) {
	if (settled) return;
	settled = true;
	emit('close', products);
}

function onOpenChange(value: boolean) {
	if (!value) settle(undefined);
}

async function loadCatalog() {
	const current = ++generation;
	loading.value = true;
	error.value = '';
	try {
		const searchTerm = search.value.trim();
		const categoryFilter
			= category.value !== 'all'
				? ` and categories/code eq '${category.value.replaceAll('\'', '\'\'')}'`
				: '';
		const all: Product[] = [];
		let skip = 0;
		let upstreamTotal = Number.POSITIVE_INFINITY;

		while (skip < upstreamTotal && skip < CATALOG_CAP) {
			const response: Partial<BaseODataResp<Product>> = auth.hasCustomStaffRoles
				? await $fetch<{ data: Product[]; count: number }>('/merchant/events/merchandise', {
						query: { skip, search: searchTerm || undefined, category: category.value === 'all' ? undefined : category.value },
					})
				: await $api.product.getMany({
						type_id: 1,
						$top: FETCH_SIZE,
						$skip: skip,
						$count: true,
						...(searchTerm ? { $search: searchTerm } : {}),
						$expand: 'type,variants,thumbnail,categories',
						$filter: `is_active eq true and status eq 'published'${categoryFilter}`,
					});
			if (current !== generation) return;

			const batch = response.data ?? response.value ?? [];
			upstreamTotal = response['@odata.count'] ?? response.count ?? 0;
			for (const product of batch) {
				if (product.code) seen.set(rowId(product), product);
				all.push(product);
			}
			skip += batch.length;
			if (!batch.length || batch.length < FETCH_SIZE) break;
		}

		catalog.value = all;
		if (page.value > 1) {
			const nextTotal = pageEligibleEventAddons(all, excludedSet.value, 1, PAGE_SIZE).total;
			const maxPage = Math.max(1, Math.ceil(nextTotal / PAGE_SIZE) || 1);
			if (page.value > maxPage) page.value = maxPage;
		}
	} catch (cause) {
		if (current === generation) {
			error.value = cause instanceof Error ? cause.message : t('eventManagement.addons.loadFailed');
			catalog.value = [];
		}
	} finally {
		if (current === generation) loading.value = false;
	}
}

function confirmAdd() {
	if (loading.value || !selected.value.length) return;
	settle(selected.value);
}

watch([search, category], () => {
	page.value = 1;
	loading.value = true;
	error.value = '';
	generation += 1;
	clearTimeout(searchTimer);
	searchTimer = setTimeout(() => void loadCatalog(), 250);
});

watch(total, (value) => {
	const maxPage = Math.max(1, Math.ceil(value / PAGE_SIZE) || 1);
	if (page.value > maxPage) page.value = maxPage;
});

onMounted(() => {
	void loadCatalog();
});

onBeforeUnmount(() => {
	generation += 1;
	clearTimeout(searchTimer);
});
</script>
