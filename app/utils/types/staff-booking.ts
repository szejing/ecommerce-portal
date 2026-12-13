export type StaffBooking = {
	role_id: string;
	required: boolean;
	excluded_staff_ids: string[];
	priority_staff_ids: string[];
};
