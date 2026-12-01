import HttpFactory from '~/repository/factory';
import MerchantRoutes from '~/repository/routes.client';
import type { CatalogDeleteConfirmation, CatalogDeletePreview, CatalogDeleteResponse } from '~/repository/base/catalog-deletion';
import type { CreateProductTagReq } from './models/request/create-product-tag.req';
import type { UpdateProductTagReq } from './models/request/update-product-tag.req';
import type { ProductTagResp } from './models/response/product-tag.resp';
import type { ProductTagReq } from './models/request/product-tag.req';
import type { BaseODataReq } from '~/repository/base/base.req';
import type { BaseODataResp } from '~/repository/base/base.resp';
import type { Tag } from '~/utils/types/tag';

class ProductTagModule extends HttpFactory {
	private RESOURCE = MerchantRoutes.ProductTags;

	async getMany(query: BaseODataReq): Promise<BaseODataResp<Tag>> {
		return await this.call<BaseODataResp<Tag>>({
			method: 'GET',
			url: `${this.RESOURCE.Many()}`,
			query,
		});
	}

	async getSingle(id: number) {
		return await this.call<any>({
			method: 'GET',
			url: `${this.RESOURCE.Single(id)}`,
		});
	}

	async create(tag: CreateProductTagReq): Promise<ProductTagResp> {
		return await this.call<any>({
			method: 'POST',
			url: `${this.RESOURCE.Create()}`,
			body: tag,
		});
	}

	async update(id: number, tag: UpdateProductTagReq): Promise<ProductTagResp> {
		return await this.call<any>({
			method: 'PATCH',
			url: `${this.RESOURCE.Update(id)}`,
			body: tag,
		});
	}

	async deletePreview(id: number): Promise<CatalogDeletePreview> {
		return this.call({ method: 'POST', url: this.RESOURCE.DeletePreview(id) });
	}

	async delete(tag: ProductTagReq, confirmation: CatalogDeleteConfirmation): Promise<CatalogDeleteResponse> {
		return this.call({ method: 'DELETE', url: this.RESOURCE.Delete(tag.id), body: confirmation });
	}

	async restore(tag: ProductTagReq): Promise<ProductTagResp> {
		return await this.call<any>({
			method: 'PATCH',
			url: `${this.RESOURCE.Restore(tag.id)}`,
		});
	}
}

export default ProductTagModule;
