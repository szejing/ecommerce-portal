import { describe, expect, it } from 'bun:test';
import { Routes } from '../../server/routes.server';

describe('Product server proxy routes', () => {
	it('uses the management endpoint for product slug lookup', () => {
		expect(Routes.Products.BySlug('oil-replacement')).toBe('products/management/by-slug/oil-replacement');
	});

	it('has a Nitro proxy handler for product slug lookup', async () => {
		const file = Bun.file(
			new URL('../../server/routes/merchant/products/by-slug/[slug].get.ts', import.meta.url),
		);

		expect(await file.exists()).toBe(true);
	});
});
