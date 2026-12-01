<template>
	<div v-if="validVariations.length > 0 && variantRows.length > 0" class="space-y-4">
		<h4 class="text-sm font-semibold text-highlighted">{{ t('components.variantList.title') }}</h4>

		<!-- Apply to All -->
		<div class="space-y-2 mb-2">
			<div class="flex flex-wrap items-center gap-3">
				<UInput
					v-model="applyAll.orig"
					:placeholder="t('components.variantList.pricePlaceholder')"
					type="number"
					size="sm"
					class="max-w-44"
					:ui="{ base: 'ps-12' }"
					:aria-label="t('components.variantList.price')"
				>
					<template #leading>
						<span class="text-xs text-neutral-400">{{ currencyCode }}</span>
					</template>
				</UInput>
				<UInput
					v-model="applyAll.sale"
					:placeholder="t('components.variantList.salePricePlaceholder')"
					type="number"
					size="sm"
					class="max-w-44"
					:ui="{ base: 'ps-12' }"
					:aria-label="t('components.variantList.salePrice')"
				>
					<template #leading>
						<span class="text-xs text-neutral-400">{{ currencyCode }}</span>
					</template>
				</UInput>
			</div>
			<div class="flex flex-wrap items-center gap-3">
				<UCheckbox
					v-model="applyAll.manage_inventory"
					name="applyAllManageInventory"
					:label="t('components.zInput.manageInventory')"
					color="success"
					:indeterminate="applyAll.manage_indeterminate"
					@update:model-value="onApplyAllManageChange"
				/>
				<UCheckbox
					v-model="applyAll.allow_preorder"
					name="applyAllAllowPreorder"
					:label="t('components.zInput.allowPreorder')"
					color="success"
					:disabled="!applyAll.manage_inventory && !applyAll.manage_indeterminate"
					:indeterminate="applyAll.allow_indeterminate"
				/>
				<UInput
					v-if="applyAll.manage_inventory || applyAll.manage_indeterminate"
					v-model="applyAll.inventory_quantity"
          placeholder="Available Quantity"
					type="number"
					size="sm"
					class="max-w-36"
					:min="0"
					step="1"
          aria-label="Available Quantity"
				/>
				<UButton color="primary" variant="soft" size="sm" @click="applyToAll">
					{{ t('components.variantList.applyToAll') }}
				</UButton>
			</div>
		</div>

		<!-- Variants Table -->
		<div class="border border-default rounded-lg overflow-x-auto">
			<table class="w-full text-sm">
				<thead class="bg-muted border-b border-default">
					<tr>
						<th v-for="(variation, vIdx) in validVariations" :key="'header-' + vIdx" class="text-left px-3 py-2 text-xs font-semibold text-default">
							<div class="flex items-center gap-1">
								<span class="w-2 h-2 rounded-full bg-primary-500 shrink-0" />
								{{ variationDisplayName(variation, vIdx) }}
							</div>
						</th>
						<th class="text-left px-3 py-2 text-xs font-semibold text-default">
							<span class="text-red-500">*</span> {{ t('components.variantList.price') }}
						</th>
						<th class="text-left px-3 py-2 text-xs font-semibold text-default">
							{{ t('components.variantList.salePrice') }}
						</th>
						<th v-if="showStockColumn" class="text-left px-3 py-2 text-xs font-semibold text-default">
              Available Quantity
						</th>
						<th class="w-12 px-3 py-2">
							<span class="sr-only">{{ t('components.variantList.edit') }}</span>
						</th>
					</tr>
				</thead>
				<tbody>
					<template v-for="(row, rowIdx) in variantRows" :key="row.key">
						<tr
							class="border-b border-default last:border-b-0 hover:bg-muted/50 cursor-pointer"
							@click="onRowClick($event, rowIdx)"
						>
							<!-- Single variation -->
							<template v-if="validVariations.length === 1">
								<td class="px-3 py-2 text-highlighted font-medium">
									{{ row.optionLabels[0] }}
								</td>
							</template>
							<!-- Two variations with rowspan grouping -->
							<template v-else>
								<td v-if="isFirstInGroup(rowIdx)" :rowspan="groupSizes.get(row.optionLabels[0] ?? '')" class="px-3 py-2 text-highlighted font-medium align-top border-r border-default">
									{{ row.optionLabels[0] }}
								</td>
								<td class="px-3 py-2 text-default">
									{{ row.optionLabels[1] }}
								</td>
							</template>

							<!-- Original Sell Price -->
							<td class="px-3 py-2 align-top">
								<UFormField
									v-slot="{ error }"
									:name="`variants.${rowIdx}.price_types.0.orig_sell_price`"
									:label="undefined"
									class="[&_.ui-form-field-label]:sr-only"
								>
									<div class="flex flex-col gap-0.5">
										<UInput
											v-model.number="row.variant.price_types![0]!.orig_sell_price"
											type="number"
											size="sm"
											class="max-w-44"
											:ui="{ base: 'ps-12' }"
											:trailing-icon="error ? ICONS.ERROR_OUTLINE : undefined"
											@update:model-value="emitVariants"
										>
											<template #leading>
												<span class="text-xs text-neutral-400">{{ currencyCode }}</span>
											</template>
										</UInput>
									</div>
								</UFormField>
							</td>

							<!-- Sale Price -->
							<td class="px-3 py-2 align-top">
								<UInput
									v-model.number="row.variant.price_types![0]!.sale_price"
									type="number"
									size="sm"
									class="max-w-44"
									:ui="{ base: 'ps-12' }"
									@blur="clearInvalidSale(row.variant)"
									@update:model-value="emitVariants"
								>
									<template #leading>
										<span class="text-xs text-neutral-400">{{ currencyCode }}</span>
									</template>
								</UInput>
							</td>

							<!-- Stock (On Hand) when Manage Inventory is on -->
							<td v-if="showStockColumn" class="px-3 py-2 align-top">
								<UInput
									v-if="row.variant.manage_inventory"
									v-model.number="row.variant.inventory_quantity"
									type="number"
									size="sm"
									class="max-w-28"
									:min="0"
									step="1"
									:placeholder="t('components.variantList.stockPlaceholder')"
                aria-label="Available Quantity"
									@update:model-value="emitVariants"
								/>
								<span v-else class="text-neutral-400">—</span>
							</td>

							<td class="px-3 py-2 align-top">
								<div class="flex items-center gap-1">
									<UButton
										:icon="ICONS.PENCIL"
										color="neutral"
										variant="ghost"
										size="xs"
										:aria-label="t('components.variantList.edit')"
										@click.stop="openVariantDetail(rowIdx)"
									/>
									<UButton
										v-if="allowVariantRemoval"
										:icon="ICONS.TRASH"
										color="error"
										variant="ghost"
										size="xs"
										class="min-h-11 min-w-11 justify-center"
										:aria-label="t('catalogDeletion.removeVariant')"
										@click.stop="stageVariantRemoval(row.key)"
									/>
								</div>
							</td>
						</tr>
					</template>
				</tbody>
			</table>
		</div>
	</div>
</template>

<script lang="ts" setup>
import { ZInputProductVariantDetail } from '#components';
import type { ProductCreate } from '~/utils/types/form/product-creation';
import type { Product, ProductVariantInput } from '~/utils/types/product';
import type { ProductOptionInput } from '~/utils/types/product-option';
import type { ProductVariationInput } from '~/utils/types/product-variation';
import {
	applyVariantDetailPayload,
	applyVariantListInventoryToAll,
	applyVariantListPricesToAll,
	getValidProductOptions,
	getValidProductVariations,
	normalizeSalePrice,
	resolveApplyAllInventoryFromVariants,
	resolveProductVariationId,
	seedVariantInventoryFromProduct,
	shouldOpenVariantDetailFromRowClick,
} from '~/utils/product-variant-list';
import { ICONS } from '~/utils/icons';
import { successNotification } from '~/stores/AppUi/AppUi';

const { t } = useI18n();
const overlay = useOverlay();

const props = defineProps<{
	product: Product | ProductCreate;
	variations: ProductVariationInput[] | undefined;
	variants: ProductVariantInput[] | undefined;
	allowVariantRemoval?: boolean;
}>();

const emit = defineEmits<{ 'update:variants': [variants: ProductVariantInput[]] }>();

const applyAll = reactive({
	orig: undefined as number | undefined,
	sale: undefined as number | undefined,
	manage_inventory: false,
	allow_preorder: false,
	inventory_quantity: undefined as number | undefined,
	manage_indeterminate: false,
	allow_indeterminate: false,
});

const onApplyAllManageChange = (value: boolean | 'indeterminate') => {
	applyAll.manage_indeterminate = false;
	if (value !== true) {
		applyAll.allow_preorder = false;
		applyAll.allow_indeterminate = false;
		applyAll.inventory_quantity = undefined;
	}
};

const syncApplyAllInventoryFromRows = () => {
	const reflection = resolveApplyAllInventoryFromVariants(variantRows.value.map((row) => row.variant));
	applyAll.manage_inventory = reflection.manage_inventory;
	applyAll.allow_preorder = reflection.allow_preorder;
	applyAll.inventory_quantity = reflection.inventory_quantity;
	applyAll.manage_indeterminate = reflection.manage_indeterminate;
	applyAll.allow_indeterminate = reflection.allow_indeterminate;
};

type VariantRow = {
	key: string;
	optionLabels: string[];
	options: ProductOptionInput[];
	variant: ProductVariantInput;
};

const variantRows = ref<VariantRow[]>([]);
const removedKeys = new Set<string>();

const showStockColumn = computed(() => variantRows.value.some((row) => row.variant.manage_inventory));

const validVariations = computed(() => getValidProductVariations(props.variations));

const validOptions = (variation: ProductVariationInput) => getValidProductOptions(variation);

const variationDisplayName = (variation: ProductVariationInput, index: number) => {
	const trimmed = variation.name?.trim();
	return trimmed || t('components.variations.variationLabel', { index: index + 1 });
};

const groupSizes = computed(() => {
	const sizes = new Map<string, number>();
	for (const row of variantRows.value) {
		const label = row.optionLabels[0] ?? '';
		sizes.set(label, (sizes.get(label) ?? 0) + 1);
	}
	return sizes;
});

const isFirstInGroup = (rowIdx: number) =>
	variantRows.value[rowIdx - 1]?.optionLabels[0] !== variantRows.value[rowIdx]?.optionLabels[0];

const currencyCode = computed(() => {
	return props.product.price_types?.[0]?.currency_code ?? 'MYR';
});

const createDefaultVariant = (name: string, options: ProductOptionInput[]): ProductVariantInput => {
	const basePrice = props.product.price_types?.[0];
	const variant: ProductVariantInput = {
		name,
		is_active: true,
		variant_code: props.product.code ? `${props.product.code}_${name}` : name,
		product_code: props.product.code,
		options,
		inventory_quantity: 0,
		price_types: [
			{
				orig_sell_price: basePrice?.orig_sell_price ?? 0,
				cost_price: basePrice?.cost_price ?? 0,
				sale_price: normalizeSalePrice(basePrice?.sale_price),
				currency_code: basePrice?.currency_code ?? 'MYR',
			},
		],
	};
	seedVariantInventoryFromProduct([variant], {
		manage_inventory: !!props.product.manage_inventory,
		allow_preorder: !!props.product.allow_preorder,
		inventory_quantity: Number(props.product.inventory_quantity ?? 0),
	});
	return variant;
};

const emitVariants = () => {
	const variants = variantRows.value.map((row) => JSON.parse(JSON.stringify(row.variant)));
	emit('update:variants', variants);
	syncApplyAllInventoryFromRows();
};

const stageVariantRemoval = (key: string) => {
	removedKeys.add(key);
	variantRows.value = variantRows.value.filter(row => row.key !== key);
	emitVariants();
};

const clearInvalidSale = (variant: ProductVariantInput) => {
	const priceType = variant.price_types?.[0];
	if (!priceType) return;
	priceType.sale_price = normalizeSalePrice(priceType.sale_price);
	emitVariants();
};

const openVariantDetail = async (rowIdx: number) => {
	const row = variantRows.value[rowIdx];
	if (!row) return;

	const otherSkus = variantRows.value.filter((_, index) => index !== rowIdx).map((r) => r.variant.sku);
	const title = row.optionLabels
		.map((label) => label?.trim())
		.filter((label): label is string => !!label)
		.join(' · ');
	const modal = overlay.create(ZInputProductVariantDetail);
	const instance = modal.open({
		variant: JSON.parse(JSON.stringify(row.variant)) as ProductVariantInput,
		otherSkus,
		currencyCode: currencyCode.value,
		title,
	});

	const payload = await instance.result;
	if (!payload) return;

	applyVariantDetailPayload(row.variant, payload);
	emitVariants();
};

const onRowClick = (event: MouseEvent, rowIdx: number) => {
	if (!shouldOpenVariantDetailFromRowClick(event.target)) return;
	void openVariantDetail(rowIdx);
};

// Rebuild variant rows when variations change, preserving existing variant data.
// Do not watch props.variants here — emitVariants() updates the parent, which would re-trigger the watch and loop.
const hasInitializedVariantRows = ref(false);

watch(
	validVariations,
	(vars) => {
		if (vars.length === 0) {
			variantRows.value = [];
			if (hasInitializedVariantRows.value) {
				emitVariants();
			} else {
				hasInitializedVariantRows.value = true;
			}
			return;
		}

		const oldMap = new Map<string, VariantRow>();
		for (const row of variantRows.value) {
			oldMap.set(row.key, row);
		}

		const propsMap = new Map<string, ProductVariantInput>();
		for (const variant of props.variants ?? []) {
			const savedValues = vars.map(variation => {
				const id = resolveProductVariationId(variation);
				if (id === undefined) return;
				return variant.options?.find(option => (option.variation_id ?? ('option_id' in option ? option.option_id : undefined)) === id)?.value;
			});
			const key = savedValues.every(Boolean) ? savedValues.join('_') : variant.name;
			if (key) propsMap.set(key, variant);
		}

		const newRows: VariantRow[] = [];
		const addRow = (key: string, optionLabels: string[], options: ProductOptionInput[]) => {
			if (removedKeys.has(key)) return;
			const existing = oldMap.get(key);
			if (existing) {
				newRows.push(existing);
				return;
			}
			const saved = propsMap.get(key);
			if (props.allowVariantRemoval && !hasInitializedVariantRows.value && !saved) {
				// The saved product can already have individual combinations removed.
				removedKeys.add(key);
				return;
			}
			newRows.push({
				key,
				optionLabels,
				options,
				variant: saved ? JSON.parse(JSON.stringify(saved)) : createDefaultVariant(key, options),
			});
		};

		const [first, second] = vars;
		if (!first) return;
		for (const firstOption of validOptions(first)) {
			const firstValue = { variation_id: resolveProductVariationId(first, firstOption), value: firstOption.value };
			if (!second) {
				addRow(firstOption.value, [firstOption.value], [firstValue]);
				continue;
			}
			for (const secondOption of validOptions(second)) {
				const secondValue = { variation_id: resolveProductVariationId(second, secondOption), value: secondOption.value };
				addRow(`${firstOption.value}_${secondOption.value}`, [firstOption.value, secondOption.value], [firstValue, secondValue]);
			}
		}

		variantRows.value = newRows;
		syncApplyAllInventoryFromRows();
		if (hasInitializedVariantRows.value) {
			emitVariants();
		} else {
			hasInitializedVariantRows.value = true;
		}
	},
	{ immediate: true, deep: true },
);

const applyToAll = () => {
	const variants = variantRows.value.map((row) => row.variant);
	applyVariantListPricesToAll(variants, applyAll.orig, applyAll.sale);
	applyVariantListInventoryToAll(variants, applyAll.manage_inventory, applyAll.allow_preorder, applyAll.inventory_quantity);
	applyAll.manage_indeterminate = false;
	applyAll.allow_indeterminate = false;
	emitVariants();
	successNotification(t('components.variantList.applyToAllSuccess'));
};
</script>
