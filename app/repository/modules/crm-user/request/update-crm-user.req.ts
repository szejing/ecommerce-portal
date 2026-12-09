import type { UserRoles } from 'yeppi-common';

export type UpdateCrmUserReq = {
	name?: string;
	email_address?: string;
	dial_code?: string;
	phone_no?: string;
	role?: UserRoles;
	is_active?: boolean;
	staff_department_id?: number | null;
	staff_role_id?: string | null;
	booking_start_date?: string;
};
