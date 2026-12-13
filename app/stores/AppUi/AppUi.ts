import { defineStore } from 'pinia';
import type { ToastNotification } from '~/utils/types/event-notification';
import { resolveNotificationMessage, type NotificationTranslateValues } from '~/utils/notification-message';

type NavigationDestination = { label: string; icon: string; to: string };
type NavigationLink = NavigationDestination & { value?: string; children?: NavigationDestination[] };

// Grouped navigation structure for UDashboardGroup (labels are i18n keys)
const default_navigations: { label: string; links: NavigationLink[] }[] = [
	// Platform Announcements (MASTER login only; store sessions exclude via exclude_routes)
	{
		label: 'nav.platform',
		links: [
			{
				label: 'nav.merchants',
				icon: ICONS.OUTLET,
				to: '/merchants',
				value: 'merchants',
			},
			{
				label: 'nav.announcements',
				icon: ICONS.SPARKLES,
				to: '/announcements',
				value: 'announcements',
				children: [
					{ label: 'nav.emailBlast', icon: ICONS.DOCUMENT, to: '/announcements/email-blast' },
					{ label: 'nav.inAppAnnouncement', icon: ICONS.ADDITIONAL, to: '/announcements/in-app' },
				],
			},
		],
	},
	// Main section
	{
		label: 'nav.main',
		links: [
			{
				label: 'nav.dashboard',
				icon: ICONS.DASHBOARD_ROUNDED,
				to: '/',
			},
			{
				label: 'nav.analytics',
				icon: ICONS.ANALYTICS,
				to: '/analytics',
				value: 'analytics',
				children: [
					{ label: 'nav.orderAnalytics', icon: ICONS.REPORT_ORDER, to: '/analytics/orders' },
					{ label: 'nav.salesAnalytics', icon: ICONS.REPORT_SALES, to: '/analytics/sales' },
					{ label: 'visitorAnalytics.title', icon: ICONS.CUSTOMER_GROUP_ROUNDED, to: '/analytics/visitors' },
				],
			},
			// Only shown if service-based (excluded via setExcludeRoutes when not)
			{
				label: 'nav.appointments',
				icon: ICONS.CALENDAR,
				to: '/appointments',
			},
			{
				label: 'nav.events',
				icon: ICONS.CALENDAR,
				to: '/events',
				value: 'events',
				children: [
					{ label: 'nav.events', icon: ICONS.LIST, to: '/events' },
					{ label: 'sponsor.title', icon: 'i-lucide-handshake', to: '/events/sponsors' },
				],
			},
			// Sales
			{
				label: 'nav.orders',
				icon: ICONS.ORDER,
				to: '/orders',
				value: 'orders',
				children: [
					{ label: 'nav.shipmentArrangement', icon: ICONS.TRUCK, to: '/orders/shipment-arrangement' },
					// Coming soon: { label: 'nav.payments', to: '/sales/payments' },
					// Coming soon: { label: 'nav.refunds', to: '/sales/refunds' },
				],
			},
			// Products
			{
				label: 'nav.products',
				icon: ICONS.PRODUCT,
				to: '/products',
				value: 'products',
				children: [
					{ label: 'nav.all_products', icon: ICONS.LIST, to: '/products/listing' },
					{ label: 'combo.title', icon: ICONS.CUBE, to: '/products/combos' },
					{ label: 'nav.categories', icon: ICONS.CATEGORY, to: '/products/categories' },
					{ label: 'nav.brands', icon: ICONS.STAR, to: '/products/brands' },
					{ label: 'nav.tags', icon: ICONS.TAG, to: '/products/tags' },
					// Coming soon: { label: 'nav.inventory', to: '/products/inventory' },
				],
			},
			{
				label: 'nav.customers',
				icon: ICONS.CUSTOMER_GROUP_ROUNDED,
				to: '/customers',
			},
			// Marketing
			{
				label: 'nav.marketing',
				icon: ICONS.SPARKLES,
				to: '/marketing',
				value: 'marketing',
				children: [
					{ label: 'nav.discounts', icon: ICONS.ADDITIONAL, to: '/marketing/discounts' },
					{ label: 'nav.shopVouchers', icon: ICONS.DOCUMENT, to: '/marketing/vouchers/shop' },
					{ label: 'nav.productVouchers', icon: ICONS.CLIPBOARD, to: '/marketing/vouchers/product' },
					{ label: 'nav.affiliates', icon: ICONS.CUSTOMER_GROUP_ROUNDED, to: '/marketing/affiliates' },
					// { label: 'nav.campaigns', to: '/marketing/campaigns' },
					// { label: 'nav.automations', to: '/marketing/automations' },
				],
			},
			// Operation
			{
				label: 'nav.operation',
				icon: ICONS.USER_GROUP_ROUNDED,
				to: '/operation',
				value: 'operation',
				children: [
					{ label: 'nav.staffs', icon: ICONS.USER_GROUP_ROUNDED, to: '/operation/staff' },
					{ label: 'nav.staffDepartments', icon: ICONS.LAYERS, to: '/operation/staff-departments' },
					{ label: 'nav.outlets', icon: ICONS.OUTLET, to: '/operation/outlets' },
				],
			},
			// Reports (coming soon)
			// {
			// 	label: 'nav.reports',
			// 	icon: ICONS.REPORT_ORDER,
			// 	to: '/reports',
			// },
			// Settings
			{
				label: 'nav.settings',
				icon: ICONS.SETTINGS_ROUNDED,
				to: '/settings',
				value: 'settings',
				children: [
					{ label: 'nav.storeProfile', icon: ICONS.OUTLET, to: '/settings/store-profile' },
					{ label: 'nav.systemSettings', icon: ICONS.SETTINGS_ROUNDED, to: '/settings/system' },
					{ label: 'nav.paymentSettings', icon: ICONS.PAYMENT_METHODS, to: '/settings/payment' },
					{ label: 'nav.taxSettings', icon: ICONS.TAX, to: '/settings/taxes' },
					{ label: 'nav.shippingSettings', icon: ICONS.TRUCK, to: '/settings/shipping' },
				],
			},
		],
	},
];

export const useAppUiStore = defineStore('appUiStore', {
	state: () => ({
		forcedShow: true as boolean,
		showSidebar: false as boolean,
		navigations: default_navigations,
		toastNotification: undefined as ToastNotification | undefined,
		modal: undefined as ToastNotification | undefined,
		excludeRoutes: [] as string[],
	}),
	actions: {
		toggleSidebar() {
			this.showSidebar = !this.showSidebar;
		},

		setExcludeRoutes(routes: string[]) {
			this.excludeRoutes = routes;
			const excluded = (value: string) => routes.includes(value);

			this.navigations = default_navigations.map((group) => ({
				...group,
				links: group.links
					.filter((link) => !excluded(link.label) && !excluded(link.to))
					.map((link) => {
						if (!link.children) return link;
						const filteredChildren = link.children.filter((child) => !excluded(child.label) && !excluded(child.to));
						return { ...link, children: filteredChildren };
					})
					.filter((link) => !link.children || link.children.length > 0),
			}));
		},

		showToast(notification: ToastNotification) {
			this.toastNotification = notification;

			if (this.toastNotification.id === undefined) {
				this.toastNotification.id = Date.now().toString();
			}

			if (this.toastNotification.timeout === undefined) {
				this.toastNotification.timeout = 3000;
			}

			if (this.toastNotification.closeButton === undefined) {
				this.toastNotification.closeButton = {
					icon: ICONS.CLOSE_ROUNDED,
					color: 'white',
					variant: 'link',
				};
			}
		},

		dismissToast() {
			this.toastNotification = undefined;
		},

		addModal(notification: ToastNotification) {
			this.modal = notification;

			if (this.modal.id === undefined) {
				this.modal.id = Date.now().toString();
			}

			if (this.modal.timeout === undefined) {
				this.modal.timeout = 3000;
			}

			if (this.modal.closeButton === undefined) {
				this.modal.closeButton = {
					icon: ICONS.CLOSE_ROUNDED,
					color: 'white',
					variant: 'link',
				};
			}
		},

		clearModal() {
			this.modal = undefined;
		},
	},
});

export const successNotification = (description: string, values?: NotificationTranslateValues) => {
	const appUiStore = useAppUiStore();
	appUiStore.showToast({
		color: 'success',
		icon: ICONS.CHECK_OUTLINE_ROUNDED,
		description: resolveNotificationMessage(description, values),
	});
};

export const failedNotification = (description: string, values?: NotificationTranslateValues) => {
	const appUiStore = useAppUiStore();
	appUiStore.showToast({
		color: 'error',
		icon: ICONS.ERROR_OUTLINE,
		description: resolveNotificationMessage(description, values),
	});
};

export const failedModal = (description: string, title?: string, values?: NotificationTranslateValues) => {
	const appUiStore = useAppUiStore();
	appUiStore.addModal({
		color: 'error',
		icon: ICONS.ERROR_OUTLINE,
		description: resolveNotificationMessage(description, values),
		title: title ? resolveNotificationMessage(title) : title,
	});
};
