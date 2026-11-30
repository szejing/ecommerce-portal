<template>
	<ZPagePanel id="taxes-codes" :title="t('nav.taxCodes')" back-to="/settings/taxes">
		<template #toolbar>
			<ZSectionFilterTaxCodes />
		</template>

		<div class="flex min-w-0 flex-col gap-3 lg:gap-6">
			<!-- Table Controls -->
			<ZTableToolbar
				v-model="filter.page_size"
				v-model:selected-column-keys="selectedColumnKeys"
				desktop-columns
				:page-size-options="options_page_size"
				:loading="loading"
				:page="filter.current_page"
				:total="taxStore.listError ? undefined : total_taxes"
				:column-options="columnOptions"
				@update:model-value="updatePageSize"
			/>

			<ZListingError v-if="taxStore.listError" :message="taxStore.listError" @retry="taxStore.getTaxes()" />
			<template v-else>
				<template v-if="initialize">
					<div class="hidden lg:block rounded-lg overflow-hidden divide-y divide-neutral-200 dark:divide-neutral-700">
						<div class="grid grid-cols-[1fr_auto] gap-4 p-4">
							<USkeleton class="h-4 w-24" />
							<USkeleton class="h-4 w-16" />
						</div>
						<div v-for="i in 5" :key="i" class="grid grid-cols-[1fr_auto] gap-4 p-4 items-center">
							<USkeleton class="h-4 w-40" />
							<USkeleton class="h-4 w-12" />
						</div>
					</div>
				</template>
				<UTable v-else class="hidden lg:block" :data="taxes" :columns="visibleColumns" :loading="loading" @select="selectTax">
					<template #empty>
						<div class="flex flex-col items-center justify-center py-12 gap-3">
							<UIcon :name="ICONS.TAX" class="w-12 h-12 text-gray-400" />
							<p class="text-sm text-gray-600 dark:text-gray-400">{{ t('pages.noTaxCodesFound') }}</p>
							<p class="text-xs text-gray-500 dark:text-gray-500">{{ t('pages.tryAdjustingFilters') }}</p>
						</div>
					</template>
				</UTable>

				<ZMobileRecordList
					v-slot="{ item }"
					:items="taxes"
					item-key="code"
					:label="t('nav.taxCodes')"
					:filtered="Boolean(filter.query)"
					:empty-title="t('pages.noTaxCodesFound')"
					:loading="initialize || loading"
				>
					<ZRecordLink @click="openTax(item)">
						<span class="block text-sm font-semibold text-highlighted">{{ item.description || item.code }}</span>
						<span v-if="item.code" class="block text-xs text-muted">{{ item.code }}</span>
						<template #trailing>
							<UBadge :color="item.is_active ? 'success' : 'neutral'" variant="subtle" size="sm">
								{{ t(item.is_active ? 'common.active' : 'common.inactive') }}
							</UBadge>
							<span class="text-xs text-muted wrap-anywhere">{{ t(item.is_inclusive ? 'table.inclusive' : 'table.exclusive') }}</span>
						</template>
					</ZRecordLink>
				</ZMobileRecordList>

				<!-- Pagination  -->
				<div v-if="!initialize && (taxes.length > 0 || filter.current_page > 1)" class="section-pagination">
					<ZPagination :page="filter.current_page" :items-per-page="filter.page_size" :total="total_taxes" :disabled="loading" @update:page="updatePage" />
				</div>
			</template>
		</div>
	</ZPagePanel>
</template>

<script lang="ts" setup>
import { ZModalConfirmation, ZModalLoading, ZModalTaxDetail } from '#components';
import { getTaxCodeColumns } from '~/utils/table-columns';
import { columnOptionsFromLabelMap } from '~/utils/table-columns/visibility';
import type { Tax } from '~/utils/types/tax';
import type { TableRow } from '@nuxt/ui';
import { options_page_size } from '~/utils/options';
import { ICONS } from '~/utils/icons';

const TAX_CODE_COLUMN_LABELS = {
	code: 'table.code',
	type: 'table.taxType',
	is_active: 'table.active',
} as const;

const { t } = useI18n();
const tax_code_columns = computed(() => getTaxCodeColumns(t));
const columnOptions = computed(() => columnOptionsFromLabelMap(t, TAX_CODE_COLUMN_LABELS));
const { selectedColumnKeys, visibleColumns } = useTableColumnVisibility(tax_code_columns, columnOptions);
useHead({ title: () => t('pages.taxCodesTitle') });

const overlay = useOverlay();
const taxStore = useTaxStore();
const { loading, taxes, filter, total_taxes, updating } = storeToRefs(taxStore);
const initialize = ref(true);

onMounted(async () => {
	initialize.value = true;
	try {
		await taxStore.getTaxes();
	} finally {
		initialize.value = false;
	}
});
const loadingModal = overlay.create(ZModalLoading, { props: { key: 'loading' } });

watch(
	() => updating.value,
	(value: boolean) => {
		if (value) {
			loadingModal.open();
		} else {
			loadingModal.close();
		}
	},
);

const deleteTax = async (code: string) => {
	const confirmModal = overlay.create(ZModalConfirmation, {
		props: {
			message: 'Are you sure you want to delete this outlet?',
			action: 'delete',
			onConfirm: async () => {
				await taxStore.deleteTax(code);
				confirmModal.close();
			},
			onCancel: () => {
				confirmModal.close();
			},
		},
	});

	confirmModal.open();
};

const selectTax = (_event: Event, row: TableRow<Tax>) => openTax(row.original);

const openTax = async (tax: Tax) => {
	const taxModal = overlay.create(ZModalTaxDetail, {
		props: {
			tax: JSON.parse(JSON.stringify(tax)),
			onUpdate: async (_tax: Tax) => {
				await taxStore.updateTax(tax.code, {
					..._tax,
					metadata: tax.metadata || undefined,
				});
				taxModal.close();
			},
			onDelete: async () => {
				taxModal.close();
				await deleteTax(tax.code);
			},
			onCancel: () => {
				taxModal.close();
			},
		},
	});

	taxModal.open();
};

const updatePage = async (page: number) => {
	await taxStore.updatePage(page);
};

const updatePageSize = async (size: number) => {
	await taxStore.updatePageSize(size);
};

</script>

<style scoped></style>
