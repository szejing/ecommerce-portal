export type StaffAppointmentRequest = {
	submission_id?: string;
	prod_code: string;
	prod_variant_code?: string;
	qty: number;
	start_date_time: string;
	requested_staff_id?: string | null;
	customer: { name: string; dial_code: string; phone_no: string; email_address?: string };
	outlet_code?: string;
	collection_mode: 'none' | 'offline' | 'link';
	collection_amt: number;
	payment_method?: string;
	payment_ref?: string;
};
