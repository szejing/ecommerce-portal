export type CategoryDeleteWarning = {
	id: 'category' | 'products' | 'discounts';
	message: string;
	count?: number;
	items?: { code: string; description?: string }[];
};

export type CategoryDeletePreview = {
	confirmation_token?: string;
	warnings: CategoryDeleteWarning[];
	blocker?: string;
};

export type DeleteProductCategoryResp = {
	success: boolean;
	message: string;
};
