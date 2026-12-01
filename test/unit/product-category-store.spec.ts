import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useProductCategoryStore } from '../../app/stores/ProductCategory/ProductCategory';
import type { Category } from '../../app/utils/types/category';

vi.mock('../../app/stores/AppUi/AppUi', () => ({
	successNotification: vi.fn(),
	failedNotification: vi.fn(),
}));

const getMany = vi.fn();
const update = vi.fn();
const deletePreview = vi.fn();
const deleteCategory = vi.fn();

describe('merchant category management', () => {
	beforeEach(() => {
		setActivePinia(createPinia());
		vi.resetAllMocks();
		getMany.mockResolvedValue({ data: [], '@odata.count': 0 });
		update.mockResolvedValue({ category: { code: 'TREE' } });
		deleteCategory.mockResolvedValue({ success: true, message: 'Deleted successfully' });

		vi.stubGlobal('useNuxtApp', () => ({
			$api: { category: { getMany, update, deletePreview, delete: deleteCategory } },
		}));
	});

	it('shows legacy seeded roots and keeps the hierarchy during search', async () => {
		const tree: Category[] = [
			{
				code: 'TREE',
				is_internal: true,
				category_children: [{ code: 'CHILD', description: 'Bicycle' }, { code: 'OTHER' }],
			},
		];
		getMany.mockResolvedValue({ data: tree, '@odata.count': 3 });
		const store = useProductCategoryStore();
		await store.getCategoriesForTree();
		expect(store.getDisplayCategories.map(({ code }) => code)).toEqual(['TREE']);

		store.filter.query = ' bicycle ';
		expect(store.getDisplayCategories).toMatchObject([
			{ code: 'TREE', category_children: [{ code: 'CHILD' }] },
		]);
		expect(store.categories[0]?.category_children).toHaveLength(2);
	});

	it('omits an inactive branch from new assignments', async () => {
		getMany.mockResolvedValue({
			data: [
				{ code: 'OFF', is_active: false, category_children: [{ code: 'CHILD', is_active: true }] },
				{ code: 'ON', category_children: [{ code: 'HIDDEN', is_active: false }, { code: 'VISIBLE' }] },
			],
			'@odata.count': 5,
		});
		const store = useProductCategoryStore();
		await store.getCategoriesForTree();

		expect(store.assignableCategories).toMatchObject([
			{ code: 'ON', category_children: [{ code: 'VISIBLE' }] },
		]);
		expect(store.categories).toHaveLength(2);
	});

	it('only offers parents that keep the entire moved branch within three levels', async () => {
		getMany.mockResolvedValue({
			data: [
				{ code: 'TREE', category_children: [{ code: 'CHILD' }] },
				{ code: 'OTHER', category_children: [{ code: 'SECOND', category_children: [{ code: 'THIRD' }] }] },
			],
			'@odata.count': 5,
		});
		const store = useProductCategoryStore();
		await store.getCategoriesForTree();

		expect(store.getParentCategoryOptions('TREE')).toEqual([{ code: 'OTHER', label: 'OTHER' }]);
		expect(store.getParentCategoryOptions()).toContainEqual({ code: 'SECOND', label: 'OTHER / SECOND' });
		expect(store.getParentCategoryOptions()).not.toContainEqual({ code: 'THIRD', label: 'OTHER / SECOND / THIRD' });
	});

	it('sends a null parent when moving a category to the root', async () => {
		const store = useProductCategoryStore();
		await store.updateCategory('TREE', { description: 'Tree', is_active: true, parent_category: null });

		expect(update).toHaveBeenCalledWith('TREE', expect.objectContaining({ parent_category_code: null }));
	});

	it('sends the deactivation confirmation with the update', async () => {
		const store = useProductCategoryStore();
		await store.updateCategory('TREE', { description: 'Tree', is_active: false, confirm_deactivation: true });

		expect(update).toHaveBeenCalledWith('TREE', expect.objectContaining({ is_active: false, confirm_deactivation: true }));
	});

	it('leaves the category as-is when a later warning is declined', async () => {
		deletePreview.mockResolvedValue({
			confirmation_token: 'token',
			warnings: [{ id: 'products', message: 'Two product links', count: 2 }, { id: 'discounts', message: 'One discount', count: 1 }],
		});
		const confirm = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
		const store = useProductCategoryStore();

		await store.deleteCategory('TREE', confirm);

		expect(confirm.mock.calls.map(([warning]) => warning.id)).toEqual(['products', 'discounts']);
		expect(deleteCategory).not.toHaveBeenCalled();
	});

	it('asks again with a fresh preview after a concurrent change', async () => {
		deletePreview
			.mockResolvedValueOnce({ confirmation_token: 'old', warnings: [{ id: 'category', message: 'Confirm deletion' }] })
			.mockResolvedValueOnce({ confirmation_token: 'new', warnings: [{ id: 'products', message: 'One product link', count: 1 }] });
		deleteCategory.mockRejectedValueOnce({ statusCode: 409, message: 'Category impact changed' });
		const confirm = vi.fn().mockResolvedValue(true);
		const store = useProductCategoryStore();

		await store.deleteCategory('TREE', confirm);

		expect(confirm.mock.calls.map(([warning]) => warning.id)).toEqual(['category', 'products']);
		expect(deleteCategory.mock.calls).toEqual([
			['TREE', { confirmation_token: 'old', accepted_warning_ids: ['category'] }],
			['TREE', { confirmation_token: 'new', accepted_warning_ids: ['products'] }],
		]);
	});
});
