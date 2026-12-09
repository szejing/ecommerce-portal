import HttpFactory from '~/repository/factory';
import MerchantRoutes from '~/repository/routes.client';

export const VIEW_OWN_APPOINTMENTS = 'appointments.view_own';

export type StaffRoleType = 'standard' | 'service_provider';
export type StaffRoleInput = {
	name: string;
	role_type: StaffRoleType;
	permissions: string[];
};
export type StaffRole = StaffRoleInput & { id: string };
export type StaffRoleMember = { id: string; name: string; effective_from: string };
export type StaffBooking = {
	role_id: string;
	required: boolean;
	excluded_staff_ids: string[];
	priority_staff_ids: string[];
};
export type StaffTimeOffInput = { start_date_time: string; end_date_time: string };
export type StaffTimeOff = StaffTimeOffInput & { id: string };

class StaffRoleModule extends HttpFactory {
	private readonly routes = MerchantRoutes.StaffRoles;

	list() {
		return this.call<{ roles: StaffRole[] }>({ method: 'GET', url: this.routes.Many() });
	}

	create(body: StaffRoleInput) {
		return this.call<{ role: StaffRole }>({ method: 'POST', url: this.routes.Many(), body });
	}

	update(id: string, body: StaffRoleInput) {
		return this.call<{ role: StaffRole }>({ method: 'PATCH', url: this.routes.Single(id), body });
	}

	members(id: string) {
		return this.call<{ members: StaffRoleMember[] }>({ method: 'GET', url: this.routes.Members(id) });
	}

	timeOff(staffId: string) {
		return this.call<{ time_off: StaffTimeOff[] }>({ method: 'GET', url: this.routes.TimeOff(staffId) });
	}

	addTimeOff(staffId: string, body: StaffTimeOffInput) {
		return this.call<{ time_off: StaffTimeOff }>({ method: 'POST', url: this.routes.TimeOff(staffId), body });
	}

	removeTimeOff(staffId: string, id: string) {
		return this.call<{ message: string }>({ method: 'DELETE', url: this.routes.TimeOffEntry(staffId, id) });
	}
}

export default StaffRoleModule;
