export const commissionCategories = ['event', 'product', 'service', 'unclassified'] as const;
export type CommissionCategory = typeof commissionCategories[number];

export type StatementFilters = {
	category?: CommissionCategory;
	event_id?: string;
	from?: string;
	to?: string;
};

export type CommissionReportQuery = StatementFilters & {
	affiliate_id?: string;
	page: number;
	page_size: number;
};

export type CommissionOptionKind = 'affiliate' | 'event';
export type CommissionOptionsQuery = { kind: CommissionOptionKind; search: string; page: number };
