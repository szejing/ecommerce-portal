import type { EventAffiliateAssignmentReq } from '../request/event-affiliate.req';

export type EventAffiliateAssignment = EventAffiliateAssignmentReq & { affiliate_id: string; slug: string };

export type EventAffiliateReportRow = {
	affiliate_id: string;
	slug: string;
	currency_code: string;
	transaction_count: number;
	eligible_net_sales: number;
	accrued_commission: number;
};

export type EventAffiliateReport = {
	rows: EventAffiliateReportRow[];
	from: string | null;
	to: string;
	generated_at: string;
	needs_refund_review_count: number;
};
