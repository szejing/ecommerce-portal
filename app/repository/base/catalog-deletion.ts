import type { ProductStatus } from 'yeppi-common';

export type CatalogDeleteWarning = {
	id: string;
	message: string;
	count?: number;
	items?: { code: string; description?: string }[];
};

export type CatalogDeletePreview = {
	confirmation_token?: string;
	warnings: CatalogDeleteWarning[];
	blocker?: string;
};

export type CatalogDeleteConfirmation = {
	confirmation_token: string;
	accepted_warning_ids: string[];
};

export type CatalogDeleteResponse = {
	success: boolean;
	message: string;
};

export type ProductVariantDeletionsPreviewRequest = {
	variant_codes: string[];
	sellable_variant_codes?: string[];
	is_active?: boolean;
	status?: ProductStatus;
};
