export type StaffRoleType = 'standard' | 'service_provider';
export type StaffRoleInput = {
	name: string;
	role_type: StaffRoleType;
	permissions: string[];
};
export type StaffTimeOffInput = { start_date_time: string; end_date_time: string };
