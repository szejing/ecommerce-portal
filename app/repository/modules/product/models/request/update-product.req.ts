import type { CreateProductReq } from './create-product.req';
import type { CatalogDeleteConfirmation } from '~/repository/base/catalog-deletion';

export type UpdateProductReq = CreateProductReq & {
	slug?: string;
	appointment_deposit_amt?: number | null;
	variant_deletion_confirmation?: CatalogDeleteConfirmation;
};
