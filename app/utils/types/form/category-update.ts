import type { CategoryInput } from '../category';

export type CategoryUpdate = {
	description: string;
	is_active: boolean;
	parent_category?: CategoryInput | null;
	thumbnail?: File;
	images?: File[];
	confirm_deactivation?: true;
};
