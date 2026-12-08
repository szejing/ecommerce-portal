import type { CategoryDeleteWarning } from '../response/delete-product-category.resp';

export type DeleteProductCategoryReq = {
	confirmation_token: string;
	accepted_warning_ids: CategoryDeleteWarning['id'][];
};
