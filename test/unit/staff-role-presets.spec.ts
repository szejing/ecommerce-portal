import { describe, expect, it } from 'vitest';
import { staffRolePreset } from '../../app/utils/staff-role-permissions';

const resources = [
	'events', 'products',
	'settings.roles', 'settings.payment', 'settings.tax_codes', 'settings.tax_rules',
	'settings.store_profile', 'settings.system', 'settings.shipping_methods', 'settings.shipping_zones',
	'marketing.discounts', 'marketing.shop_vouchers', 'marketing.product_vouchers', 'marketing.affiliates',
];
const ownPermissions = ['appointments.view_own', 'appointments.edit_own', 'sales.view_own', 'customers.view_own'];

describe('Staff Role presets', () => {
	it('starts Admin with every permission', () => {
		expect(staffRolePreset('admin')).toEqual([
			...ownPermissions,
			...resources.flatMap((resource) => [resource + '.view', resource + '.edit', resource + '.delete']),
		]);
	});

	it('starts Staff with every permission except deletion', () => {
		expect(staffRolePreset('staff')).toEqual([
			...ownPermissions,
			...resources.flatMap((resource) => [resource + '.view', resource + '.edit']),
		]);
	});

	it('starts Service Provider with appointment permissions only', () => {
		expect(staffRolePreset('service_provider')).toEqual(['appointments.view_own', 'appointments.edit_own']);
	});
});
