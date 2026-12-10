export const STAFF_ROLE_TYPES = ['admin', 'staff', 'service_provider'] as const;
export type StaffRoleType = (typeof STAFF_ROLE_TYPES)[number];
export type StaffRoleInput = {
	name: string;
	role_type: StaffRoleType;
	permissions: string[];
};
export type StaffTimeOffInput = { start_date_time: string; end_date_time: string };
