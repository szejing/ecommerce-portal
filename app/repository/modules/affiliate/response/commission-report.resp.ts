import type { CommissionCategory } from '../request/commission-report.req';

export type CommissionOptionsResponse = { items: { id: string; label: string }[]; has_more: boolean };

export type CommissionRow = {
	order_no: string;
	affiliate_id: string;
	affiliate_slug: string;
	category: CommissionCategory;
	event_id?: string | null;
	event_name?: string | null;
	currency_code: string;
	recorded_at: string;
	date_basis: 'completion' | 'recorded';
	eligible_net_sales: number | string | null;
	commission: number | string | null;
	status: 'accrued' | 'recorded' | 'needs_review' | 'reversed' | 'not_eligible';
	review_reason?: string | null;
};

export type CommissionSummary = {
	currency_code: string;
	transaction_count: number;
	eligible_net_sales: number | string | null;
	commission: number | string | null;
	unknown_sales_count: number;
};

type StatementTotals = {
	from: string;
	to: string;
	generated_at: string;
	transaction_count: number;
	summary: CommissionSummary[];
};

export type CommissionReportResponse = StatementTotals & {
	rows: CommissionRow[];
	total: number;
	page: number;
	page_size: number;
};

export type StatementRecipient = {
	masked_email: string | null;
	verified: boolean;
	can_verify: boolean;
};

export type StatementStatus = 'draft' | 'sending' | 'sent' | 'failed' | 'delivery_unknown';
export type StatementDelivery = { id: string; status: StatementStatus };
export type StatementRecord = StatementTotals & StatementDelivery & { masked_email: string | null; sent_at?: string | null };
export type StatementPreview = StatementRecord & { rows: CommissionRow[] };
