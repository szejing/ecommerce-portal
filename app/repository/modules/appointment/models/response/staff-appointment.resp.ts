export type StaffAppointmentQuote = { subtotal: number; tax: number; total: number; currency_code: string; deposit_required_amt: number };
export type StaffAppointmentResult = {
	appointment_code: string;
	order_no: string;
	payable_total: number;
	received_amt: number;
	outstanding_amt: number;
	payment_request_id?: string;
	checkout_url?: string;
	payment_url?: string;
	payment_error?: string;
	notification_error?: string;
};
export type StaffAppointmentPaymentLinkResp = { payment_request_id: string; checkout_url?: string; payment_url?: string; amount: number };
export type StaffAppointmentPaymentStatusResp = { status: string; amount: number; received_amt: number; outstanding_amt: number };
export type AppointmentConfirmationResp = { status: boolean };
export type AppointmentSlot = { start_time: string; end_time: string; available: boolean };
