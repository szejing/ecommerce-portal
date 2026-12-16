import { expect, it } from 'vitest';
import { canOpenStaffPortalPath, staffPortalLanding } from '../../app/utils/staff-portal-routes';

const grants = (...items: string[]) => (permission: string) => items.includes(permission);

it('opens only the granted Settings page and its parent overview', () => {
	const has = grants('settings.payment.view');

	expect(staffPortalLanding(has)).toBe('/settings');
	expect(canOpenStaffPortalPath('/settings/payment', has)).toBe(true);
	expect(canOpenStaffPortalPath('/settings/payment/methods', has)).toBe(true);
	expect(canOpenStaffPortalPath('/settings/payment/types', has)).toBe(false);
	expect(canOpenStaffPortalPath('/settings/roles-permissions', has)).toBe(false);
	expect(canOpenStaffPortalPath('/marketing', has)).toBe(false);
});

it('requires Add/Edit on a create page', () => {
	const path = '/marketing/discounts/create';

	expect(canOpenStaffPortalPath(path, grants('marketing.discounts.view'))).toBe(false);
	expect(canOpenStaffPortalPath(path, grants('marketing.discounts.view', 'marketing.discounts.edit'))).toBe(true);
});

it('keeps Shop and Product voucher pages separate', () => {
	const has = grants('marketing.product_vouchers.view');

	expect(staffPortalLanding(has)).toBe('/marketing');
	expect(canOpenStaffPortalPath('/marketing/vouchers', has)).toBe(true);
	expect(canOpenStaffPortalPath('/marketing/vouchers/V1', has)).toBe(true);
	expect(canOpenStaffPortalPath('/marketing/vouchers/create', has)).toBe(false);
	expect(canOpenStaffPortalPath('/marketing/vouchers/product', has)).toBe(true);
	expect(canOpenStaffPortalPath('/marketing/vouchers/shop', has)).toBe(false);
});

it('permits viewing event participants and requires edit for event and sponsor creation', () => {
	const view = grants('events.view');
	expect(staffPortalLanding(view)).toBe('/events');
	expect(canOpenStaffPortalPath('/events/abc', view)).toBe(true);
	expect(canOpenStaffPortalPath('/events/sponsors/create', view)).toBe(false);
	expect(canOpenStaffPortalPath('/events/create', grants('events.view', 'events.edit'))).toBe(true);
});
