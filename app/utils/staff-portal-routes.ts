type HasPermission = (permission: string) => boolean;

const resources = [
	['/events', 'events'],
	['/settings/roles-permissions', 'settings.roles'],
	['/settings/payment/methods', 'settings.payment'],
	['/settings/taxes/codes', 'settings.tax_codes'],
	['/settings/taxes/groups', 'settings.tax_codes'],
	['/settings/taxes/rules', 'settings.tax_rules'],
	['/settings/store-profile', 'settings.store_profile'],
	['/settings/system', 'settings.system'],
	['/settings/configuration', 'settings.system'],
	['/settings/reasons', 'settings.system'],
	['/settings/shipping/methods', 'settings.shipping_methods'],
	['/settings/shipping/zones', 'settings.shipping_zones'],
	['/marketing/discounts', 'marketing.discounts'],
	['/marketing/vouchers/shop', 'marketing.shop_vouchers'],
	['/marketing/vouchers/product', 'marketing.product_vouchers'],
	['/marketing/affiliates', 'marketing.affiliates'],
] as const;

const voucherRoot = '/marketing/vouchers';
const overviews = new Set([
	'/settings',
	'/settings/payment',
	'/settings/taxes',
	'/settings/shipping',
	'/marketing',
]);

function matches(path: string, root: string) {
	return path === root || path.startsWith(root + '/');
}

export function canOpenStaffPortalPath(path: string, has: HasPermission) {
	path = path.replace(/\/$/, '') || '/';
	if (path === '/my-appointments') return true;
	if (matches(path, '/my-appointments')) return has('appointments.view_own');

	const createPage = path.endsWith('/create');
	const canOpen = (resource: string) => has(resource + '.view') && (!createPage || has(resource + '.edit'));
	const specific = resources.find(([root]) => matches(path, root));
	if (specific) return canOpen(specific[1]);

	// Voucher detail and create URLs are shared by both voucher lists.
	const overview = matches(path, voucherRoot) ? voucherRoot : path;
	if (overview !== voucherRoot && !overviews.has(overview)) return false;
	return resources.some(([root, resource]) => matches(root, overview) && canOpen(resource));
}

export function staffPortalLanding(has: HasPermission) {
	if (has('appointments.view_own')) return '/my-appointments';
	return ['/settings', '/marketing', '/events'].find((path) => canOpenStaffPortalPath(path, has)) ?? '/my-appointments';
}
