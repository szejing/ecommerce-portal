import type { ImageReq } from '../../../image/models/request/image.req';

export type UpdateProductCategoryReq = {
	description: string;
	is_active: boolean | undefined;
	confirm_deactivation?: true;
	images: ImageReq[] | undefined | null;
	thumbnail: ImageReq | undefined | null;
	parent_category_code: string | undefined | null;
};
