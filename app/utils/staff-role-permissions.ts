import { VIEW_OWN_APPOINTMENTS } from '~/repository/modules/staff-role/staff-role';
import type { StaffRoleType } from '~/repository/modules/staff-role/models/request/staff-role.req';

type PermissionItem = { value: string; label: string };
type PermissionGroup = { label: string; items: PermissionItem[]; full?: boolean };

function crudPermissions(resource: string, label: string, editLabel = 'staffRoles.addEdit'): PermissionGroup {
	return {
		label,
		items: [
			{ value: resource + '.view', label: 'staffRoles.view' },
			{ value: resource + '.edit', label: editLabel },
			{ value: resource + '.delete', label: 'common.delete' },
		],
		full: true,
	};
}

const appointments: PermissionGroup = {
	label: 'nav.appointments',
	items: [
		{ value: VIEW_OWN_APPOINTMENTS, label: 'staffRoles.viewOwn' },
		{ value: 'appointments.edit_own', label: 'staffRoles.editOwn' },
	],
};

export const staffRolePermissionGroups: PermissionGroup[] = [
	appointments,
	{ label: 'staffRoles.sales', items: [{ value: 'sales.view_own', label: 'staffRoles.viewOwnSales' }] },
	{ label: 'staffRoles.customers', items: [{ value: 'customers.view_own', label: 'staffRoles.viewOwnCustomers' }] },
	crudPermissions('events', 'staffRoles.events'),
	crudPermissions('products', 'staffRoles.products', 'staffRoles.editAction'),
	crudPermissions('settings.roles', 'staffRoles.rolePermissions'),
	crudPermissions('settings.payment', 'nav.paymentMethods'),
	crudPermissions('settings.tax_codes', 'nav.taxCodes'),
	crudPermissions('settings.tax_rules', 'nav.taxRules'),
	crudPermissions('settings.store_profile', 'nav.storeProfile'),
	crudPermissions('settings.system', 'nav.systemSettings'),
	crudPermissions('settings.shipping_methods', 'pages.shippingMethods'),
	crudPermissions('settings.shipping_zones', 'nav.shippingZones'),
	crudPermissions('marketing.discounts', 'nav.discounts'),
	crudPermissions('marketing.shop_vouchers', 'nav.shopVouchers'),
	crudPermissions('marketing.product_vouchers', 'nav.productVouchers'),
	crudPermissions('marketing.affiliates', 'nav.affiliates'),
];

export function staffRolePreset(roleType: StaffRoleType): string[] {
	const groups = roleType === 'service_provider'
		? [appointments]
		: staffRolePermissionGroups;
	const permissions = groups.flatMap(({ items }) => items.map(({ value }) => value));
	return roleType === 'staff' ? permissions.filter((value) => !value.endsWith('.delete')) : permissions;
}
