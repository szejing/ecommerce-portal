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
				<div v-else class="max-h-[min(42dvh,22rem)] overflow-y-auto overscroll-contain rounded-lg border border-default" :aria-busy="loading">
					<ZLoading v-if="loading" />
					<p v-else-if="!choices.length" class="px-3 py-6 text-center text-sm text-muted">{{ t('eventManagement.addons.noEligibleProducts') }}</p>
					<ul v-else class="divide-y divide-default">
						<li v-for="product in choices" :key="product.code">
							<button
								type="button"
								class="grid min-h-14 w-full cursor-pointer grid-cols-[1.25rem_2.25rem_minmax(0,1fr)] items-center gap-3 px-3 py-2 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
								:aria-pressed="selected?.code === product.code"
								:class="selected?.code === product.code ? 'bg-success/10' : 'hover:bg-elevated'"
								@click="toggleProduct(product)"
							>
								<span
									class="flex size-5 items-center justify-center rounded-full border"
									:class="selected?.code === product.code ? 'border-success text-success' : 'border-accented'"
									aria-hidden="true"
								>
									<UIcon v-if="selected?.code === product.code" name="i-lucide-check" class="size-4" />
								</span>
								<ZImage :src="product.thumbnail?.url || ''" :width="36" :height="36" />
								<span class="min-w-0 whitespace-normal wrap-anywhere">
									<span class="block text-sm font-semibold text-highlighted">{{ product.name || product.code }}</span>
									<span class="flex flex-wrap items-center gap-x-2 gap-y-1">
										<span v-if="product.name" class="min-w-0 text-xs text-muted">{{ product.code }}</span>
										<UBadge v-if="product.composition === 'fixed_combo'" size="xs" variant="soft" color="info">{{ t('eventManagement.addons.comboBadge') }}</UBadge>
									</span>
								</span>
							</button>
						</li>
					</ul>
				</div>
				<div v-if="total > 0" class="flex justify-end">
					<ZPagination v-model:page="page" :items-per-page="PAGE_SIZE" :total="total" />
				</div>
			</div>
		</template>
		<template #footer>
			<div class="flex w-full flex-wrap items-center justify-between gap-3">
				<span role="status" aria-atomic="true" class="text-sm font-medium text-muted tabular-nums">
					{{ t('eventManagement.addons.selectedCount', { count: selected ? 1 : 0 }) }}
				</span>
				<UButton
					type="button"
					class="min-h-11"
					:label="t('eventManagement.addons.addItem')"
					icon="i-lucide-plus"
					:disabled="loading || !selected"
					@click="confirmAdd"
				/>
			</div>
		</template>
	</UModal>
</template>

<script setup lang="ts">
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
let searchTimer: ReturnType<typeof setTimeout> | undefined;

const excludedSet = computed(() => new Set(props.excludeProductCodes?.map(code => code.toUpperCase())));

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

function toggleProduct(product: Product) {
	selected.value = selected.value?.code === product.code ? undefined : product;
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
	if (loading.value || !selected.value?.code) return;
	settle(selected.value);
}

watch([search, category], () => {
	page.value = 1;
	selected.value = undefined;
	loading.value = true;
	error.value = '';
	generation += 1;
	clearTimeout(searchTimer);
	searchTimer = setTimeout(() => void loadCatalog(), 250);
});

watch(excludedSet, () => {
	if (!selected.value?.code) return;
	if (excludedSet.value.has(selected.value.code.toUpperCase())) {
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

onBeforeUnmount(() => {
	generation += 1;
	clearTimeout(searchTimer);
});
</script>
