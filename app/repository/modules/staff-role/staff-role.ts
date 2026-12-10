import HttpFactory from '~/repository/factory';
import MerchantRoutes from '~/repository/routes.client';
import type { StaffRoleInput, StaffTimeOffInput } from './models/request/staff-role.req';
import type { StaffRole, StaffRoleMember, StaffTimeOff } from './models/response/staff-role.resp';

export const VIEW_OWN_APPOINTMENTS = 'appointments.view_own';

class StaffRoleModule extends HttpFactory {
	private async readList<Item, Key extends string>(url: string, key: Key): Promise<Record<Key, Item[]>> {
		const limit = 100;
		const items: Item[] = [];
		for (let offset = 0; ; offset += limit) {
			const page = await this.call<Record<Key, Item[]>>({ method: 'GET', url, query: { limit, offset } });
			items.push(...page[key]);
			if (page[key].length < limit) return { ...page, [key]: items };
		}
	}

	private readonly routes = MerchantRoutes.StaffRoles;

	list() {
		return this.readList<StaffRole, 'roles'>(this.routes.Many(), 'roles');
	}

	get(id: string) {
		return this.call<{ role: StaffRole }>({ method: 'GET', url: this.routes.Single(id) });
	}

	create(body: StaffRoleInput) {
		return this.call<{ role: StaffRole }>({ method: 'POST', url: this.routes.Many(), body });
	}

	update(id: string, body: StaffRoleInput) {
		return this.call<{ role: StaffRole }>({ method: 'PATCH', url: this.routes.Single(id), body });
	}

	remove(id: string) {
		return this.call<{ message: string }>({ method: 'DELETE', url: this.routes.Single(id) });
	}

	members(id: string) {
		return this.readList<StaffRoleMember, 'members'>(this.routes.Members(id), 'members');
	}

	timeOff(staffId: string) {
		return this.readList<StaffTimeOff, 'time_off'>(this.routes.TimeOff(staffId), 'time_off');
	}

	addTimeOff(staffId: string, body: StaffTimeOffInput) {
		return this.call<{ time_off: StaffTimeOff }>({ method: 'POST', url: this.routes.TimeOff(staffId), body });
	}

	removeTimeOff(staffId: string, id: string) {
		return this.call<{ message: string }>({ method: 'DELETE', url: this.routes.TimeOffEntry(staffId, id) });
	}
}

export default StaffRoleModule;
