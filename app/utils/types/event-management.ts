import type { TicketStatus } from 'yeppi-common';

export type AdmissionHistoryRow = {
	id: string;
	to_status: TicketStatus;
	staff_id: string;
	created_at: string;
};

export type EventUpdateDraft = { subject: string; message: string };
export type EventUpdatePreview = EventUpdateDraft & { recipient_count: number };
export type EventUpdateDelivery = { sent: number; failed: number; skipped: number };

export interface Participant {
	id: string;
	order_no: string;
	record_type: string;
	participant_name: string | null;
	participant_email?: string | null;
	participant_phone?: string | null;
	holder_customer_no?: string | null;
	buyer_name?: string | null;
	buyer_email?: string | null;
	buyer_phone?: string | null;
	vehicle_plate?: string | null;
	ticket_type_name: string;
	payment_status: string;
	first_check_in_at: string | null;
	created_at: string;
	status: string;
	transferred?: boolean;
	refunded?: boolean;
}

export type ParticipantsPage = { tickets: Participant[]; total: number; registered: number; attended: number };
export type ParticipantFilters = { search: string; ticket_type_id: string; payment: string; attendance: string; sort: string };
