import type { StaffRoleInput, StaffTimeOffInput } from '../request/staff-role.req';

export type StaffRole = StaffRoleInput & { id: string };
export type StaffRoleMember = { id: string; name: string; effective_from: string };
export type StaffTimeOff = StaffTimeOffInput & { id: string };
