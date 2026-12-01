import { defineStore } from 'pinia';
import { options_page_size } from '~/utils/options';
import type { CategoryCreate } from '~/utils/types/form/category-creation';
import type { CategoryUpdate } from '~/utils/types/form/category-update';
import { activeCategoryTree, categoryPaths, searchCategoryTree } from '~/utils/category-tree';
import type { CategoryDeleteWarning } from '~/repository/modules/product-category/models/response/delete-product-category.resp';
import type { Category } from '~/utils/types/category';
import { failedNotification, successNotification } from '../AppUi/AppUi';
import type { ErrorResponse } from 'yeppi-common';
import { dir } from '~/utils/constants/dir';
import type { ImageReq } from '~/repository/modules/image/models/request/image.req';

type CategoryFilter = {
	query: string;
	page_size: number;
	current_page: number;
};

const initialEmptyCategory: CategoryCreate = {
	code: '',
	description: undefined,

	is_active: true,

	is_internal: false,

	// thumbnail
	thumbnail: undefined,

	// images
	images: undefined,

	// parent category
	parent_category: undefined,
};

const initialEmptyCategoryFilter: CategoryFilter = {
	query: '',
	page_size: options_page_size[0] as number,
	current_page: 1,
};

export const useProductCategoryStore = defineStore('productCategoryStore', {
	state: () => ({
		loading: false as boolean,
		listError: undefined as string | undefined,
		adding: false as boolean,
		updating: false as boolean,
		exporting: false as boolean,
		categories: [] as Category[],
		total_categories: 0 as number,
		new_category: structuredClone(initialEmptyCategory),
		errors: [] as string[],
		filter: { ...initialEmptyCategoryFilter },
	}),
	getters: {
		getDisplayCategories: state => searchCategoryTree(state.categories, state.filter.query),
		assignableCategories: state => activeCategoryTree(state.categories),
		getParentCategoryOptions: state => (editedCode?: string) => {
			const paths = categoryPaths(state.categories);
			const branchHeight = paths.reduce((height, path) => {
				const editedIndex = path.findIndex(category => category.code === editedCode);
				return editedIndex === -1 ? height : Math.max(height, path.length - editedIndex);
			}, 1);

			return paths.flatMap((path) => {
				const category = path.at(-1);
				if (!category || path.length + branchHeight > 3 || path.some(parent => parent.code === editedCode)) return [];
				return [{ code: category.code, label: path.map(parent => parent.description || parent.code).join(' / ') }];
			});
		},
	},
	actions: {
		resetNewCategory() {
			this.new_category = structuredClone(initialEmptyCategory);
		},

		async updatePageSize(size: number) {
			this.filter.page_size = size;

			if (this.filter.page_size > this.categories.length) {
				this.filter.current_page = 1;
				return;
			}

			this.getCategoriesForTree();
		},

		async updatePage(page: number) {
			this.filter.current_page = page;

			if (this.filter.current_page < 0 || this.categories.length === this.total_categories) {
				return;
			}

			this.getCategoriesForTree();
		},

		/** Fetches all categories (no pagination) for tree view. */
		async getCategoriesForTree() {
			this.loading = true;
			const { $api } = useNuxtApp();

			this.listError = undefined;
			try {
				const { data, '@odata.count': total } = await $api.category.getMany({ $count: true });

				if (data) {
					this.categories = data;
					this.total_categories = total ?? 0;
				}
			} catch (err: unknown | ErrorResponse) {
				const message = (err as ErrorResponse).message ?? 'Failed to load categories';
				this.listError = message;
				failedNotification(message);
			} finally {
				this.loading = false;
			}
		},

		async createCategory(): Promise<boolean> {
			this.adding = true;
			this.loading = true;

			const { $api } = useNuxtApp();

			try {
				let images: ImageReq[] = [];
				if (this.new_category.images) {
					const resp = await $api.image.uploadMultiple(this.new_category.images, `${dir.categories}/${this.new_category.code}`);
					images = resp.images.map((image) => ({
						id: image.id,
						url: image.url,
					}));
				}

				let thumbnail: ImageReq | undefined;
				if (this.new_category.thumbnail) {
					const resp = await $api.image.upload(this.new_category.thumbnail, `${dir.categories}/${this.new_category.code}`);
					thumbnail = {
						id: resp.image.id,
						url: resp.image.url,
					};
				}

				const data = await $api.category.create({
					code: this.new_category.code,
					description: this.new_category.description,
					is_internal: this.new_category.is_internal,
					is_active: this.new_category.is_active,
					images: images,
					thumbnail: thumbnail,
					parent_category_code: this.new_category.parent_category?.code,
				});

				if (data.category) {
					successNotification(`${data.category.code} - Category Created !`);
					this.categories.push(data.category);
				}
				this.resetNewCategory();
				return true;
			} catch (err: unknown | ErrorResponse) {
				const message = (err as ErrorResponse).message ?? 'Failed to create category';
				failedNotification(message);
				return false;
			} finally {
				this.adding = false;
				this.loading = false;
			}
		},
		async updateCategory(code: string, category: CategoryUpdate): Promise<boolean> {
			this.updating = true;

			const { $api } = useNuxtApp();

			try {
				let images: ImageReq[] | undefined;
				if (category.images) {
					const resp = await $api.image.uploadMultiple(category.images, `${dir.categories}/${code}`);
					images = resp.images.map((image) => ({
						id: image.id,
						url: image.url,
					}));
				}

				let thumbnail: ImageReq | undefined;
				if (category.thumbnail) {
					const resp = await $api.image.upload(category.thumbnail, `${dir.categories}/${code}`);
					thumbnail = {
						id: resp.image.id,
						url: resp.image.url,
					};
				}

				const data = await $api.category.update(code, {
					description: category.description,
					is_active: category.is_active,
					images,
					thumbnail,
					parent_category_code: category.parent_category === null ? null : category.parent_category?.code,
					confirm_deactivation: category.confirm_deactivation,
				});

				if (!data.category) return false;
				successNotification('categoryManagement.updateSuccess');
				await this.getCategoriesForTree();
				return true;
			} catch (err: unknown | ErrorResponse) {
				const message = (err as ErrorResponse).message ?? 'Failed to process category';
				failedNotification(message);
				return false;
			} finally {
				this.updating = false;
			}
		},
		async deleteCategory(code: string, confirm: (warning: CategoryDeleteWarning, isLast: boolean) => Promise<boolean>) {
			const { $api } = useNuxtApp();
			try {
				while (true) {
					const preview = await $api.category.deletePreview(code);
					if (preview.blocker) {
						failedNotification('categoryManagement.deleteBlocked');
						return;
					}
					if (!preview.confirmation_token || !preview.warnings.length) {
						failedNotification('categoryManagement.deleteFailed');
						return;
					}

					const acceptedWarningIds: CategoryDeleteWarning['id'][] = [];
					for (const [index, warning] of preview.warnings.entries()) {
						if (!await confirm(warning, index === preview.warnings.length - 1)) return;
						acceptedWarningIds.push(warning.id);
					}

					try {
						const result = await $api.category.delete(code, {
							confirmation_token: preview.confirmation_token,
							accepted_warning_ids: acceptedWarningIds,
						});
						if (!result.success) {
							failedNotification('categoryManagement.deleteFailed');
							return;
						}
						successNotification('categoryManagement.deleteSuccess', { code });
						await this.getCategoriesForTree();
						return;
					} catch (error) {
						if ((error as ErrorResponse).statusCode !== 409) throw error;
					}
				}
			} catch (error) {
				failedNotification((error as ErrorResponse).message ?? 'categoryManagement.deleteFailed');
			}
		},
	},
});
