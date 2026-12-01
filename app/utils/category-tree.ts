import type { Category } from '~/utils/types/category';

export function categoryChildren(category: Category): Category[] {
	return category.category_children ?? category.children ?? [];
}

export function categoryPaths(categories: Category[], parents: Category[] = []): Category[][] {
	return categories.flatMap((category) => {
		const path = [...parents, category];
		return [path, ...categoryPaths(categoryChildren(category), path)];
	});
}

export function activeCategoryTree(categories: Category[]): Category[] {
	return categories
		.filter(category => category.is_active !== false)
		.map(category => ({ ...category, category_children: activeCategoryTree(categoryChildren(category)) }));
}

export function searchCategoryTree(categories: Category[], query: string): Category[] {
	const term = query.trim().toLowerCase();
	if (!term) return categories;
	return categories.flatMap((category) => {
		if (category.code.toLowerCase().includes(term) || category.description?.toLowerCase().includes(term)) {
			return [category];
		}
		const children = searchCategoryTree(categoryChildren(category), term);
		return children.length ? [{ ...category, category_children: children }] : [];
	});
}
