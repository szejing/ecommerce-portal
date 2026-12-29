export type EventAffiliateAssignmentReq = {
	rate: number;
	scope: 'tickets_only' | 'tickets_and_addons';
	is_active: boolean;
};

export type EventAffiliateReportReq = { from?: string; to?: string };
