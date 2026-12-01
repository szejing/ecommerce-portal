import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useProductStore } from '../../app/stores/Product/Product';
import { useProductTagStore } from '../../app/stores/ProductTag/ProductTag';

vi.mock('../../app/stores/AppUi/AppUi', () => ({
	successNotification: vi.fn(),
	failedNotification: vi.fn(),
}));

const deletePreview = vi.fn();
const remove = vi.fn();
const previewVariantDeletions = vi.fn();
const update = vi.fn();
const tag = { id: 4, value: 'Summer', total_products: 1 };

describe('catalog deletion confirmations', () => {
	beforeEach(() => {
		setActivePinia(createPinia());
		vi.resetAllMocks();
		vi.stubGlobal('useNuxtApp', () => ({
			$api: {
				tag: { deletePreview, delete: remove },
				product: { previewVariantDeletions, update },
			},
		}));
		remove.mockResolvedValue({ success: true, message: 'Deleted successfully' });
	});

	it('cancels tag deletion when the discount warning is declined', async () => {
		deletePreview.mockResolvedValue({
			confirmation_token: 'preview',
			warnings: [
				{ id: 'products', message: 'One product link', count: 1 },
				{ id: 'discounts', message: 'One discount', count: 1 },
			],
		});
		const confirm = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
		const store = useProductTagStore();
		store.tags = [tag];

		expect(await store.deleteTag(tag, confirm)).toBe(false);

		expect(confirm.mock.calls.map(([warning, last]) => [warning.id, last])).toEqual([
			['products', false],
			['discounts', true],
		]);
		expect(remove).not.toHaveBeenCalled();
		expect(store.tags).toEqual([tag]);
	});

	it('saves product edits and confirmed variant removals in the same update', async () => {
		previewVariantDeletions.mockResolvedValue({
			confirmation_token: 'preview',
			warnings: [{ id: 'variants', message: 'One variant removal', count: 1 }],
		});
		update.mockResolvedValue({ product: { code: 'P1' } });
		const confirm = vi.fn().mockResolvedValue(true);
		const store = useProductStore();

		expect(await store.updateProduct({
			code: 'P1',
			name: 'Edited product',
			variants: [{ variant_code: 'REPLACEMENT', is_active: true, price_types: [{ orig_sell_price: 0 }] }],
		}, confirm)).toBe(true);

		expect(previewVariantDeletions).toHaveBeenCalledWith('P1', {
			variant_codes: ['REPLACEMENT'],
			sellable_variant_codes: ['REPLACEMENT'],
		});
		expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ id: 'variants' }), true);
		expect(update).toHaveBeenCalledOnce();
		expect(update).toHaveBeenCalledWith('P1', {
			name: 'Edited product',
			variants: [{ variant_code: 'REPLACEMENT', is_active: true, price_types: [{ orig_sell_price: 0 }] }],
			variant_deletion_confirmation: {
				confirmation_token: 'preview',
				accepted_warning_ids: ['variants'],
			},
		});
	});

	it('asks again when variant dependencies change and leaves the editor unchanged when declined', async () => {
		previewVariantDeletions
			.mockResolvedValueOnce({ confirmation_token: 'old', warnings: [{ id: 'variants', message: 'One variant' }] })
			.mockResolvedValueOnce({ confirmation_token: 'new', warnings: [{ id: 'variants', message: 'Two variants' }] });
		update.mockRejectedValueOnce({ statusCode: 409, message: 'Dependencies changed' });
		const confirm = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);

		expect(await useProductStore().updateProduct({ code: 'P1', variants: [] }, confirm)).toBe(false);
		expect(confirm.mock.calls.map(([warning]) => warning.message)).toEqual(['One variant', 'Two variants']);
		expect(update).toHaveBeenCalledOnce();
	});
});
