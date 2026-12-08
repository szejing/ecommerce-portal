import { FormProductCatalogDeleteWarning } from '#components';
import type { ConfirmCatalogWarning } from '~/composables/confirmCatalogDeletion';

export function useCatalogDeleteConfirmation() {
	const overlay = useOverlay();

	return (
		name: string,
		finalAction: 'common.delete' | 'catalogDeletion.saveAndRemoveVariants' = 'common.delete',
	): ConfirmCatalogWarning => async (warning, isLast) => {
		const modal = overlay.create(FormProductCatalogDeleteWarning, {
			props: { name, warning, isLast, finalAction },
		});
		return (await modal.open().result) === true;
	};
}
