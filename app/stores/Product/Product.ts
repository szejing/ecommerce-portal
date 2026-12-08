import { defineStore } from 'pinia';
import { getFormattedDate, ProductStatus, type ErrorResponse } from 'yeppi-common';
import { options_page_size } from '~/utils/options';
import type { Product } from '~/utils/types/product';
import type { CatalogDeleteConfirmation, ProductVariantDeletionsPreviewRequest } from '~/repository/base/catalog-deletion';
import { confirmCatalogDeletion, type ConfirmCatalogWarning } from '~/composables/confirmCatalogDeletion';
import { failedNotification, successNotification } from '../AppUi/AppUi';
import type { ProductCreate, ProductUpdate } from '~/utils/types/form/product-creation';
import { dir } from '~/utils/constants/dir';
import type { CatalogProductType } from '~/repository/base/base.resp';
import type { ImageReq } from '~/repository/modules/image/models/request/image.req';
import type { UpdateProductReq } from '~/repository/modules/product/models/request/update-product.req';
import type { ProductImportStreamResult, ProductImportTemplateType } from '~/repository/modules/product/product';
import { resolveProductImportStoppedSummary, resolveProductImportSummary } from '~/utils/product-import-feedback';
import { comboListingQuery, type ComboListingFilter } from '~/utils/combo-listing';
import { buildProductListingQueryExtras, type ProductListingQuery } from '~/utils/product-listing-filter';

export const PRODUCT_FILTER_DEBOUNCE_MS = 500;

const PRODUCT_LISTING_EXPAND = ['price_types', 'thumbnail', 'type', 'variants'] as const;

export type ProductFailure = { kind: 'request_failed'; message: string };
export type ProductRefreshOutcome = { status: 'completed' } | { status: 'stale' } | { status: 'failed'; failure: ProductFailure };
export type ProductMutationOutcome = { status: 'completed'; product: Product } | { status: 'failed'; failure: ProductFailure };

let productFilterTimer: ReturnType<typeof setTimeout> | undefined;
let comboFilterTimer: ReturnType<typeof setTimeout> | undefined;
let productImportController: AbortController | undefined;
let productImportElapsedTimer: ReturnType<typeof setInterval> | undefined;

const PRODUCT_IMPORT_ELAPSED_TICK_MS = 1000;

function downloadProductFile(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;
	document.body.appendChild(link);
	try {
		link.click();
	} finally {
		link.remove();
		URL.revokeObjectURL(url);
	}
}

// Aborting a fetch rejects with a DOMException, which is not an Error instance everywhere.
function isAbortError(error: unknown): boolean {
	return typeof error === 'object' && error !== null && (error as { name?: string }).name === 'AbortError';
}

export type ProductListingSort = 'recent' | 'name';

type ProductFilter = {
	sort: ProductListingSort;
	query: string;
	status: ProductStatus | undefined;
	type_id: number | undefined;
	page_size: number;
	current_page: number;
};

type ComboFilter = {
	query: string;
	status: ProductStatus | undefined;
	page_size: number;
	current_page: number;
};

const initialEmptyProductFilter: ProductFilter = {
	sort: 'recent',
	query: '',
	status: undefined,
	type_id: undefined,
	page_size: options_page_size[0] as number,
	current_page: 1,
};

const initialEmptyComboFilter: ComboFilter = {
	query: '',
	status: undefined,
	page_size: options_page_size[0] as number,
	current_page: 1,
};

const initialEmptyProduct: ProductCreate = {
	composition: 'single',
	combo_components: [],
	code: undefined,
	name: '',
	short_desc: undefined,
	long_desc: undefined,
	is_active: true,
	is_discountable: true,
	is_giftcard: false,

	status: ProductStatus.DRAFT,

	// product types
	type_id: 1,

	// categories
	category_codes: [],

	// brands
	brand_codes: [],

	// tags
	tag_ids: [],

	// thumbnail
	thumbnail: undefined,

	// images
	images: undefined,

	// price
	price_types: [
		{
			id: undefined,
			currency_code: 'MYR',
			orig_sell_price: 0,
			cost_price: undefined,
			sale_price: undefined,
		},
	],

	// variants
	variations: [],
	variants: [],

	// metadata
	metadata: undefined,
};

export const useProductStore = defineStore('productStore', {
	state: () => ({
		loading: false as boolean,
		adding: false as boolean,
		updating: false as boolean,
		exporting: false as boolean,
		importing: false as boolean,
		import_processed: 0 as number,
		import_total: null as number | null,
		import_started_at: null as number | null,
		import_elapsed_seconds: 0 as number,
		downloading_template: false as boolean,
		new_product: structuredClone(initialEmptyProduct),
		products: [] as Product[],
		total_products: 0 as number,
		product_types: [] as CatalogProductType[],
		combos: [] as Product[],
		total_combos: 0 as number,
		current_product: undefined as Product | undefined,
		filter: structuredClone(initialEmptyProductFilter),
		combo_filter: structuredClone(initialEmptyComboFilter),
		combo_loading: false as boolean,
		combo_exporting: false as boolean,
		errors: [] as string[],
		listFailure: undefined as ProductFailure | undefined,
		comboListFailure: undefined as ProductFailure | undefined,
		listingGeneration: 0 as number,
		comboListingGeneration: 0 as number,
	}),

	getters: {
		filters: (state) => ({ ...state.filter }),
		combo_filters: (state) => ({ ...state.combo_filter }),
	},

	actions: {
		resetNewProduct() {
			this.new_product = structuredClone(initialEmptyProduct);
		},

		startNewCombo(typeId: number) {
			this.resetNewProduct();
			Object.assign(this.new_product, {
				type_id: typeId,
				composition: 'fixed_combo',
				combo_components: [],
				manage_inventory: false,
				allow_preorder: false,
				inventory_quantity: 0,
			});
		},

		async getCombos(filter: ComboListingFilter): Promise<{ items: Product[]; total: number }> {
			const { $api } = useNuxtApp();
			const response = await $api.product.getMany(comboListingQuery(filter));
			return { items: response.data ?? response.value ?? [], total: response['@odata.count'] ?? response.count ?? 0 };
		},

		setComboSearch(search: string) {
			this.combo_filter.query = search;
			this.combo_filter.current_page = 1;
			if (comboFilterTimer) clearTimeout(comboFilterTimer);
			comboFilterTimer = setTimeout(() => {
				comboFilterTimer = undefined;
				void this.refreshComboListing();
			}, PRODUCT_FILTER_DEBOUNCE_MS);
		},

		setComboStatus(status: ProductStatus | undefined) {
			this.combo_filter.status = status;
			this.combo_filter.current_page = 1;
			void this.refreshComboListing();
		},

		async setComboPage(page: number): Promise<ProductRefreshOutcome> {
			this.combo_filter.current_page = page;
			return this.refreshComboListing();
		},

		async setComboPageSize(size: number): Promise<ProductRefreshOutcome> {
			this.combo_filter.page_size = size;
			this.combo_filter.current_page = 1;
			return this.refreshComboListing();
		},

		async clearComboFilters(): Promise<ProductRefreshOutcome> {
			if (comboFilterTimer) clearTimeout(comboFilterTimer);
			comboFilterTimer = undefined;
			this.combo_filter.query = '';
			this.combo_filter.status = undefined;
			this.combo_filter.current_page = 1;
			return this.refreshComboListing();
		},

		async refreshComboListing(): Promise<ProductRefreshOutcome> {
			const generation = ++this.comboListingGeneration;
			this.combo_loading = true;
			this.comboListFailure = undefined;
			try {
				const result = await this.getCombos({
					page: this.combo_filter.current_page,
					pageSize: this.combo_filter.page_size,
					search: this.combo_filter.query,
					status: this.combo_filter.status,
				});
				if (generation !== this.comboListingGeneration) return { status: 'stale' };
				this.combos = result.items;
				this.total_combos = result.total;
				return { status: 'completed' };
			} catch (err: unknown | ErrorResponse) {
				if (generation !== this.comboListingGeneration) return { status: 'stale' };
				const failure = { kind: 'request_failed' as const, message: (err as ErrorResponse).message ?? 'Failed to process combo' };
				this.comboListFailure = failure;
				return { status: 'failed', failure };
			} finally {
				if (generation === this.comboListingGeneration) this.combo_loading = false;
			}
		},

		setSearch(search: string) {
			this.filter.query = search;
			this.scheduleListingRefresh();
		},

		setStatus(status: ProductStatus | undefined) {
			this.filter.status = status;
			this.filter.current_page = 1;
			void this.refreshListing();
		},

		async applyListingOptions(status: ProductStatus | undefined, sort: ProductListingSort): Promise<ProductRefreshOutcome> {
			this.filter.status = status;
			this.filter.sort = sort;
			this.filter.current_page = 1;
			return this.refreshListing();
		},

		setTypeId(typeId: number | undefined) {
			this.filter.type_id = typeId;
			this.scheduleListingRefresh();
		},

		scheduleListingRefresh() {
			this.filter.current_page = 1;
			this.listingGeneration++;
			this.loading = true;
			if (productFilterTimer) clearTimeout(productFilterTimer);
			productFilterTimer = setTimeout(() => void this.refreshListing(), PRODUCT_FILTER_DEBOUNCE_MS);
		},

		async setPage(page: number): Promise<ProductRefreshOutcome> {
			this.filter.current_page = page;
			return this.refreshListing();
		},

		async setPageSize(size: number): Promise<ProductRefreshOutcome> {
			this.filter.page_size = size;
			this.filter.current_page = 1;
			return this.refreshListing();
		},

		async clearFilters(): Promise<ProductRefreshOutcome> {
			this.filter.query = '';
			this.filter.status = undefined;
			this.filter.type_id = undefined;
			this.filter.sort = 'recent';
			this.filter.current_page = 1;
			return this.refreshListing();
		},

		async refreshListing(): Promise<ProductRefreshOutcome> {
			if (productFilterTimer) clearTimeout(productFilterTimer);
			productFilterTimer = undefined;
			const generation = ++this.listingGeneration;
			this.loading = true;
			this.listFailure = undefined;
			const { $api } = useNuxtApp();
			try {
				const { query, status, type_id, sort } = this.filter;
				const queryParams: ProductListingQuery = {
					$top: this.filter.page_size,
					$count: true,
					$skip: (this.filter.current_page - 1) * this.filter.page_size,
					$expand: PRODUCT_LISTING_EXPAND.join(','),
					$orderby: sort === 'name' ? 'name asc,code asc' : 'updated_at desc,code asc',
					...buildProductListingQueryExtras({ status, type_id }),
				};
				if (query.trim()) queryParams.$search = query.trim();
				const resp = await $api.product.getMany(queryParams);
				if (generation !== this.listingGeneration) return { status: 'stale' };
				const items = resp.data ?? resp.value ?? [];
				const total = resp['@odata.count'] ?? resp.count;
				if (typeof total === 'number' && items.length === 0) {
					const lastPage = Math.max(1, Math.ceil(total / this.filter.page_size));
					if (this.filter.current_page > lastPage) return this.setPage(lastPage);
				}
				this.products = Array.isArray(items) ? items : [];
				this.total_products = typeof total === 'number' ? total : 0;
				this.product_types = Array.isArray(resp.product_types) ? resp.product_types : [];
				return { status: 'completed' };
			} catch (err: unknown | ErrorResponse) {
				if (generation !== this.listingGeneration) return { status: 'stale' };
				const failure = { kind: 'request_failed' as const, message: (err as ErrorResponse).message ?? 'Failed to process product' };
				this.listFailure = failure;
				return { status: 'failed', failure };
			} finally {
				if (generation === this.listingGeneration) this.loading = false;
			}
		},

		async updatePageSize(size: number) {
			await this.setPageSize(size);
		},

		async updatePage(page: number) {
			await this.setPage(page);
		},

		async getProduct(code: string): Promise<Product | undefined> {
			const { $api } = useNuxtApp();

			try {
				const data = await $api.product.getSingle(code);

				if (data.product) {
					return data.product;
				}
			} catch (err: unknown | ErrorResponse) {
				const message = (err as ErrorResponse).message ?? 'Failed to process product';
				failedNotification(message);
			}
		},

		async getProductBySlug(slug: string): Promise<Product | undefined> {
			const { $api } = useNuxtApp();

			try {
				const data = await $api.product.getSingleBySlug(slug);

				if (data.product) {
					return data.product;
				}
			} catch (err: unknown | ErrorResponse) {
				const message = (err as ErrorResponse).message ?? 'Failed to process product';
				failedNotification(message);
			}
		},

		async getProducts(): Promise<ProductRefreshOutcome> {
			return this.refreshListing();
		},

		async persistNewProduct(): Promise<ProductMutationOutcome> {
			this.adding = true;
			const { $api } = useNuxtApp();
			try {
				let images: ImageReq[] = [];
				if (this.new_product.images) {
					const resp = await $api.image.uploadMultiple(this.new_product.images as File[], `${dir.products}/${this.new_product.code}`, 'product-gallery');
					images = resp.images.map((image) => ({
						id: image.id,
						url: image.url,
					}));
				}

				let thumbnail: ImageReq | undefined;
				if (this.new_product.thumbnail) {
					const resp = await $api.image.upload(this.new_product.thumbnail as File, `${dir.products}/${this.new_product.code}`, 'product-thumbnail');
					thumbnail = {
						id: resp.image.id,
						url: resp.image.url,
					};
				}

				const data = await $api.product.create({
					...this.new_product,
					images,
					thumbnail,
				});
				this.resetNewProduct();
				return { status: 'completed', product: data.product };
			} catch (err: unknown | ErrorResponse) {
				const failure = { kind: 'request_failed' as const, message: (err as ErrorResponse).message ?? 'Failed to process product' };
				return { status: 'failed', failure };
			} finally {
				this.adding = false;
			}
		},

		async saveNewDraft(): Promise<ProductMutationOutcome> {
			this.new_product.status = ProductStatus.DRAFT;
			this.new_product.is_active = false;
			return this.persistNewProduct();
		},

		async publishNewProduct(): Promise<ProductMutationOutcome> {
			this.new_product.status = ProductStatus.PUBLISHED;
			this.new_product.is_active = true;
			return this.persistNewProduct();
		},

		async createProduct(): Promise<Product | undefined> {
			const outcome = await this.publishNewProduct();
			if (outcome.status === 'completed') return outcome.product;
		},

		async updateStatus(product: Product, is_active: boolean) {
			await this.updateProduct({ code: product.code as string, is_active });
		},

		async updateProduct(product: Partial<ProductUpdate> & { code: string }, confirm?: ConfirmCatalogWarning): Promise<boolean> {
			if (this.updating) return false;
			const code = product.code;
			this.updating = true;

			const { $api } = useNuxtApp();

			try {
				// Prepare uploads only after confirmation and reuse them if the preview changes.
				const prepareBody = async () => {
					// Only resolve images when provided (partial update)
					let images: ImageReq[] | undefined;
					if (product.images !== undefined) {
						images = [];
						if (product.images.length > 0) {
							for (const [index, image] of product.images.entries()) {
								if (image instanceof File) {
									const resp = await $api.image.upload(image, `${dir.products}/${code}`, 'product-gallery', index + 1);
									images.push({ id: resp.image.id, url: resp.image.url });
								} else {
									images.push({ id: image.id, url: image.url });
								}
							}
						}
					}

					// Only resolve thumbnail when provided (partial update)
					let thumbnail: ImageReq | undefined;
					if (product.thumbnail !== undefined) {
						if (product.thumbnail) {
							if (product.thumbnail instanceof File) {
								const resp = await $api.image.upload(product.thumbnail, `${dir.products}/${code}`, 'product-thumbnail');
								thumbnail = {
									id: resp.image.id,
									url: resp.image.url,
								};
							} else {
								thumbnail = {
									id: product.thumbnail.id,
									url: product.thumbnail.url,
								};
							}
						} else {
							thumbnail = undefined;
						}
					}

					// Build payload with only defined fields (partial update: omit = no change)
					const body: UpdateProductReq = {};
					if (product.composition !== undefined) body.composition = product.composition;
					if (product.combo_components !== undefined) body.combo_components = product.combo_components;
					if (product.manage_inventory !== undefined) body.manage_inventory = product.manage_inventory;
					if (product.allow_preorder !== undefined) body.allow_preorder = product.allow_preorder;
					if (product.appointment_deposit_amt !== undefined) body.appointment_deposit_amt = product.appointment_deposit_amt;
					if (product.inventory_quantity !== undefined) body.inventory_quantity = product.inventory_quantity;
					if (product.expected_inventory_quantity !== undefined) body.expected_inventory_quantity = product.expected_inventory_quantity;
					if (product.slug !== undefined) body.slug = product.slug;
					if (product.name !== undefined) body.name = product.name;
					if (product.short_desc !== undefined) body.short_desc = product.short_desc;
					if (product.long_desc !== undefined) body.long_desc = product.long_desc;
					if (product.is_active !== undefined) body.is_active = product.is_active;
					if (product.is_discountable !== undefined) body.is_discountable = product.is_discountable;
					if (product.is_giftcard !== undefined) body.is_giftcard = product.is_giftcard;
					if (product.status !== undefined) body.status = product.status;
					if (product.type_id !== undefined) body.type_id = product.type_id;
					if (product.metadata !== undefined) body.metadata = product.metadata;
					if (product.tag_ids !== undefined) body.tag_ids = product.tag_ids;
					if (product.brand_codes !== undefined) body.brand_codes = product.brand_codes;
					if (product.category_codes !== undefined) body.category_codes = product.category_codes;
					if (product.price_types !== undefined) body.price_types = product.price_types;
					if (product.variations !== undefined) body.variations = product.variations;
					if (product.variants !== undefined) body.variants = product.variants;
					if (thumbnail !== undefined) body.thumbnail = thumbnail;
					if (images !== undefined) body.images = images;
					return body;
				};
				let body: Awaited<ReturnType<typeof prepareBody>> | undefined;
				const save = async (confirmation?: CatalogDeleteConfirmation) => {
					body ??= await prepareBody();
					const data = await $api.product.update(code, {
						...body,
						...(confirmation ? { variant_deletion_confirmation: confirmation } : {}),
					});
					if (!data.product) throw new Error('catalogDeletion.updateFailed');
					return data.product;
				};

				let updated: Product | undefined;
				if (confirm && product.variants !== undefined) {
					const variants = product.variants;
					const request: ProductVariantDeletionsPreviewRequest = {
						variant_codes: variants.flatMap(variant => variant.variant_code ? [variant.variant_code] : []),
					};
					request.sellable_variant_codes = variants.flatMap((variant) =>
						variant.variant_code && variant.is_active !== false &&
						variant.price_types?.some(price => price.orig_sell_price != null || price.sale_price != null)
							? [variant.variant_code] : [],
					);
					if (product.is_active !== undefined) request.is_active = product.is_active;
					if (product.status !== undefined) request.status = product.status;
					updated = await confirmCatalogDeletion(
						() => $api.product.previewVariantDeletions(code, request),
						confirm,
						save,
						() => save(),
					);
				} else {
					updated = await save();
				}
				if (!updated) return false;

				successNotification(`Product ${code} Updated !`);
				this.products = this.products.map(product => product.code === code ? updated : product);

				return true;
			} catch (err: unknown | ErrorResponse) {
				const message = (err as ErrorResponse).message ?? 'catalogDeletion.updateFailed';
				failedNotification(message);
				return false;
			} finally {
				this.updating = false;
			}
		},

		async deleteProduct(code: string, confirm: ConfirmCatalogWarning): Promise<boolean> {
			if (this.updating) return false;
			this.updating = true;
			const { $api } = useNuxtApp();

			try {
				const result = await confirmCatalogDeletion(
					() => $api.product.deletePreview(code),
					confirm,
					confirmation => $api.product.delete({ code }, confirmation),
				);
				if (!result) return false;
				if (!result.success) throw new Error(result.message || 'catalogDeletion.failed');

				if (this.products.some(product => product.code === code)) this.total_products = Math.max(0, this.total_products - 1);
				if (this.combos.some(product => product.code === code)) this.total_combos = Math.max(0, this.total_combos - 1);
				this.products = this.products.filter(product => product.code !== code);
				this.combos = this.combos.filter(product => product.code !== code);
				successNotification('catalogDeletion.deleted', { name: code });
				return true;
			} catch (error) {
				failedNotification((error as ErrorResponse).message ?? 'catalogDeletion.failed');
				return false;
			} finally {
				this.updating = false;
			}
		},

		async deleteVariant(code: string, variantCode: string, confirm: ConfirmCatalogWarning): Promise<boolean> {
			if (this.updating) return false;
			this.updating = true;
			const { $api } = useNuxtApp();

			try {
				const result = await confirmCatalogDeletion(
					() => $api.product.deleteVariantPreview(code, variantCode),
					confirm,
					confirmation => $api.product.deleteVariant(code, variantCode, confirmation),
				);
				if (!result) return false;
				if (!result.success) throw new Error(result.message || 'catalogDeletion.failed');

				this.products = this.products.map(product => product.code === code
					? { ...product, variants: product.variants?.filter(variant => variant.variant_code !== variantCode) }
					: product);
				if (this.current_product?.code === code) {
					this.current_product.variants = this.current_product.variants?.filter(variant => variant.variant_code !== variantCode);
				}
				successNotification('catalogDeletion.deleted', { name: variantCode });
				return true;
			} catch (error) {
				failedNotification((error as ErrorResponse).message ?? 'catalogDeletion.failed');
				return false;
			} finally {
				this.updating = false;
			}
		},

		async importProducts(file: File, templateType: ProductImportTemplateType = 'wemotoo'): Promise<ProductImportStreamResult | undefined> {
			this.importing = true;
			this.import_processed = 0;
			this.import_total = null;
			this.import_started_at = Date.now();
			this.import_elapsed_seconds = 0;
			productImportController = new AbortController();

			if (productImportElapsedTimer) clearInterval(productImportElapsedTimer);
			productImportElapsedTimer = setInterval(() => {
				if (!this.import_started_at) return;
				this.import_elapsed_seconds = Math.floor((Date.now() - this.import_started_at) / 1000);
			}, PRODUCT_IMPORT_ELAPSED_TICK_MS);

			const { $api, $i18n } = useNuxtApp();

			try {
				const result = await $api.product.importProducts(file, templateType, {
					signal: productImportController.signal,
					onProgress: ({ processed, total }) => {
						this.import_processed = processed;
						this.import_total = total;
					},
				});

				if (result.stopped) {
					failedNotification(resolveProductImportStoppedSummary(this.import_processed, this.import_total, $i18n.t));
				} else {
					const summary = resolveProductImportSummary(result, $i18n.t);

					if (summary.failed) {
						failedNotification(summary.message);
					} else {
						successNotification(summary.message);
					}
				}

				await this.getProducts();
				return result;
			} catch (err: unknown | ErrorResponse) {
				if (isAbortError(err)) {
					failedNotification(resolveProductImportStoppedSummary(this.import_processed, this.import_total, $i18n.t));
					await this.getProducts();
					return undefined;
				}

				const message = (err as ErrorResponse).message ?? (err instanceof Error ? err.message : 'Failed to import products');
				failedNotification(message);
				throw new Error(message, { cause: err });
			} finally {
				if (productImportElapsedTimer) clearInterval(productImportElapsedTimer);
				productImportElapsedTimer = undefined;
				productImportController = undefined;
				this.importing = false;
			}
		},

		stopImportProducts() {
			productImportController?.abort();
		},

		async downloadImportTemplate() {
			const { $api } = useNuxtApp();
			this.downloading_template = true;

			try {
				const blob = await $api.product.downloadImportTemplate();
				downloadProductFile(blob, `product_import_template_${getFormattedDate(new Date(), 'yyyyMMdd_HHmmss')}.xlsx`);
				successNotification('Product import template downloaded');
			} catch (err: unknown | ErrorResponse) {
				const message = (err as ErrorResponse).message ?? 'Failed to download product import template';
				failedNotification(message);
			} finally {
				this.downloading_template = false;
			}
		},

		async exportProducts() {
			if (this.exporting) return;
			const { $api, $i18n } = useNuxtApp();
			this.exporting = true;
			try {
				const blob = await $api.product.exportProducts();
				downloadProductFile(blob, `products_${getFormattedDate(new Date(), 'yyyyMMdd_HHmmss')}.csv`);
			} catch (err: unknown | ErrorResponse) {
				failedNotification((err as ErrorResponse).message ?? $i18n.t('productMobileListing.exportFailed'));
			} finally {
				this.exporting = false;
			}
		},
	},
});
