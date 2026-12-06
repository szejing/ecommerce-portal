import type { LineType, OrderItemStatus } from 'yeppi-common';
import type { Image } from '~/utils/types/image';
import type { AppointmentModel } from './appointment.model';
import type { ItemTaxModel } from './item-tax.model';

export type ItemModel = {
	item_line: number;
	parent_item_line: number;
	line_type?: LineType;
	/** Event UUID for ticket / Event Add-on lines. */
	ref_id?: string | null;
	prod_code: string;
	prod_name: string;
	prod_variant_code?: string;
	prod_variant_name?: string;
	prod_variant_sku?: string;
	prod_sku?: string;
	prod_variant_barcode?: string;
	thumbnail?: Image;
	metadata?: Record<string, unknown>;
	currency_code: string;
	qty: number;
	unit_sell_price: number;
	orig_sell_price: number;
	gross_amt: number;
	disc_amt?: number;
	net_amt: number;
	gross_amt_exc: number;
	disc_amt_exc?: number;
	net_amt_exc: number;
	tax_amt_inc?: number;
	tax_amt_exc?: number;
	adj_amt?: number;
	status: OrderItemStatus;
	/** Snapshotted at Order Intake — Pre-order Line (survives later catalog changes). */
	is_preorder?: boolean;
	deposit_unit_amt?: number | null;
	deposit_required_amt?: number | null;
	appointment?: AppointmentModel;
	taxes: ItemTaxModel[];
};
