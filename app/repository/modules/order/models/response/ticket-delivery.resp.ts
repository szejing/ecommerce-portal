export type TicketDeliveryResp = {
	status: 'unavailable' | 'ready' | 'pending' | 'sending' | 'failed' | 'sent' | 'uncertain';
	attempt_count: number;
	last_attempt_at: string | null;
	next_retry_at: string | null;
	failure_reason: string | null;
	can_resend: boolean;
	can_download: boolean;
	email: string | null;
};
