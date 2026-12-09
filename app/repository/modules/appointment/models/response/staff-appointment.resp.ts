import type { StaffAppointmentRequest } from '../request/staff-appointment.req';

export type StaffAppointmentQuote = { subtotal: number; tax: number; total: number; currency_code: string; deposit_required_amt: number };
export type StaffAppointmentResult = {
	appointment_code: string;
	order_no: string;
	payable_total: number;
	received_amt: number;
	outstanding_amt: number;
	collection_mode?: StaffAppointmentRequest['collection_mode'];
	collection_amt?: number;
	payment_method?: string;
	currency_code?: string;
	amount?: number;
	status?: string;
	payment_request_id?: string;
	checkout_url?: string;
	payment_url?: string;
	payment_error?: string;
	notification_error?: string;
};
export type StaffAppointmentPaymentLinkResp = { payment_request_id: string; checkout_url?: string; payment_url?: string; amount: number };
export type StaffAppointmentPaymentStatusResp = { status: string; amount: number; received_amt: number; outstanding_amt: number };
export type AppointmentSlot = { start_time: string; end_time: string; available: boolean; available_staff_ids?: string[] };


export type AppointmentStaffSelection = {
	label: string;
	required: boolean;
	staff: Array<{ id: string; name: string }>;
};
export type AppointmentAvailability = { time_slots: AppointmentSlot[]; staff_selection?: AppointmentStaffSelection | null };
