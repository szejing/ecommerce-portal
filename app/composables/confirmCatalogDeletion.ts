import type { ErrorResponse } from 'yeppi-common';
import type { CatalogDeleteConfirmation, CatalogDeletePreview, CatalogDeleteWarning } from '~/repository/base/catalog-deletion';

export type ConfirmCatalogWarning = (warning: CatalogDeleteWarning, isLast: boolean) => Promise<boolean>;

export async function confirmCatalogDeletion<T>(
	loadPreview: () => Promise<CatalogDeletePreview>,
	confirm: ConfirmCatalogWarning,
	apply: (confirmation: CatalogDeleteConfirmation) => Promise<T>,
	applyWithoutRemovals?: () => Promise<T>,
): Promise<T | undefined> {
	let preview = await loadPreview();
	while (true) {
		if (preview.blocker) throw new Error(preview.blocker);
		const acceptedWarningIds: string[] = [];
		for (const [index, warning] of preview.warnings.entries()) {
			if (!await confirm(warning, index === preview.warnings.length - 1)) return;
			acceptedWarningIds.push(warning.id);
		}

		try {
			if (preview.confirmation_token && acceptedWarningIds.length) {
				return await apply({
					confirmation_token: preview.confirmation_token,
					accepted_warning_ids: acceptedWarningIds,
				});
			}
			if (!preview.warnings.length && applyWithoutRemovals) return await applyWithoutRemovals();
			throw new Error('catalogDeletion.failed');
		} catch (error) {
			if ((error as ErrorResponse).statusCode !== 409) throw error;
			const latest = await loadPreview();
			if (!latest.blocker && latest.confirmation_token === preview.confirmation_token) throw error;
			preview = latest;
		}
	}
}
