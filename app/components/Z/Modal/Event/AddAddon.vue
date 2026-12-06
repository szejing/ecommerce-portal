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
				<div class="flex flex-col gap-2 lg:flex-row lg:flex-wrap">
					<UInput
						v-model="search"
						type="search"
						:aria-label="t('eventManagement.addons.searchProducts')"
						icon="i-lucide-search"
						:placeholder="t('eventManagement.addons.searchProducts')"
						class="flex-1"
					/>
					<USelect
						v-model="category"
						:items="categoryItems"
						:placeholder="t('combo.category')"
						class="min-h-11 w-full lg:min-h-0 lg:w-44"
						:aria-label="t('combo.category')"
					/>
				</div>
				<p v-if="error" class="text-sm text-error">{{ error }}</p>
				<div class="overflow-hidden rounded-lg border border-default">
					<div class="max-h-[min(38dvh,20rem)] overflow-y-auto overscroll-contain lg:hidden" :aria-busy="loading">
						<ZLoading v-if="loading" />
						<p v-else-if="!choices.length" class="py-6 text-center text-sm text-muted">{{ t('eventManagement.addons.noEligibleProducts') }}</p>
						<ul v-else class="divide-y divide-default">
							<li v-for="product in choices" :key="rowId(product)">
								<button
									type="button"
									class="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-primary"
									:aria-pressed="selected?.code === product.code"
									:class="{ 'bg-elevated': selected?.code === product.code }"
									@click="selectProduct(product)"
								>
									<ZImage :src="product.thumbnail?.url || ''" :width="36" :height="36" />
									<span class="min-w-0 flex-1 wrap-anywhere">
										<span class="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
											<span>{{ product.name || product.code }}</span>
											<UBadge v-if="product.composition === 'fixed_combo'" size="xs" variant="soft" color="info">{{ t('eventManagement.addons.comboBadge') }}</UBadge>
										</span>
										<span v-if="product.name" class="block text-xs text-muted">{{ product.code }}</span>
									</span>
									<UIcon v-if="selected?.code === product.code" name="i-lucide-check" class="size-5 shrink-0 text-primary" aria-hidden="true" />
								</button>
							</li>
						</ul>
					</div>

					<UTable
						class="hidden lg:block"
						:data="choices"
						:columns="columns"
						:loading="loading"
						:get-row-id="rowId"
						:ui="{
							root: 'relative max-h-80 overflow-auto',
							base: 'w-full text-sm',
							tr: 'cursor-pointer',
							td: 'align-middle whitespace-normal',
						}"
						@select="onSelectRow"
					>
						<template #select-cell="{ row }">
							<div class="flex items-center justify-end gap-2">
								<UBadge v-if="row.original.composition === 'fixed_combo'" size="xs" variant="soft" color="info">{{ t('eventManagement.addons.comboBadge') }}</UBadge>
								<UIcon
									v-if="selected?.code === row.original.code"
									name="i-lucide-check"
									class="size-4 text-primary"
								/>
							</div>
						</template>
						<template #empty>
							<p class="py-6 text-center text-sm text-muted">{{ t('eventManagement.addons.noEligibleProducts') }}</p>
						</template>
					</UTable>
				</div>
				<div v-if="total > 0" class="flex justify-end">
					<ZPagination v-model:page="page" :items-per-page="PAGE_SIZE" :total="total" />
				</div>
			</div>
		</template>
		<template #footer>
			<UButton
				class="max-lg:min-h-11 max-lg:w-full max-lg:justify-center"
				:label="t('eventManagement.addons.addItem')"
				icon="i-lucide-plus"
				:disabled="!selected"
				@click="confirmAdd"
			/>
		</template>
	</UModal>
</template>

<script setup lang="ts">
import type { TableRow } from '@nuxt/ui';
import { getComboAddItemColumns } from '~/utils/table-columns';
import { pageEligibleEventAddons } from '~/utils/event-form';
import type { Product } from '~/utils/types/product';

const PAGE_SIZE = 25;
const FETCH_SIZE = 100;
const CATALOG_CAP = 500;

const props = defineProps<{
	excludeProductCodes?: string[];
}>();

const emit = defineEmits<{
	close: [product: Product | undefined];
}>();

const { t } = useI18n();
const { $api } = useNuxtApp();

const search = ref('');
const category = ref('all');
const page = ref(1);
const catalog = ref<Product[]>([]);
const seen = reactive(new Map<string, Product>());
const selected = ref<Product>();
const loading = ref(false);
const error = ref('');
let generation = 0;
let settled = false;

const columns = computed(() => getComboAddItemColumns(t));
const rowId = (product: Product) => product.code ?? '';
const excludedSet = computed(() => new Set(props.excludeProductCodes ?? []));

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

function settle(product: Product | undefined) {
	if (settled) return;
	settled = true;
	emit('close', product);
}

function onOpenChange(value: boolean) {
	if (!value) settle(undefined);
}

function selectProduct(product: Product) {
	selected.value = product;
}

function onSelectRow(_event: Event, row: TableRow<Product>) {
	if (!row.original) return;
	selectProduct(row.original);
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
			const response = await $api.product.getMany({
				$top: FETCH_SIZE,
				$skip: skip,
				$count: true,
				...(searchTerm ? { $search: searchTerm } : {}),
				$expand: 'type,variants,thumbnail,categories',
				$filter: `is_active eq true and status eq 'published' and type_id eq 1${categoryFilter}`,
			});
			if (current !== generation) return;

			const batch = response.data ?? response.value ?? [];
			upstreamTotal = response['@odata.count'] ?? response.count ?? 0;
			for (const product of batch) {
				if (product.code) seen.set(product.code, product);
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
	if (!selected.value?.code) return;
	settle(selected.value);
}

watch([search, category], () => {
	page.value = 1;
	void loadCatalog();
});

watch(excludedSet, () => {
	if (!selected.value?.code) return;
	if (excludedSet.value.has(selected.value.code)) {
		selected.value = undefined;
	}
});

watch(total, (value) => {
	const maxPage = Math.max(1, Math.ceil(value / PAGE_SIZE) || 1);
	if (page.value > maxPage) page.value = maxPage;
});

onMounted(() => {
	void loadCatalog();
});
</script>
