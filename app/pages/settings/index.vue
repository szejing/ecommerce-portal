<template>
	<ZPagePanel id="settings" :title="t('nav.settings')">
		<div class="space-y-3 lg:space-y-4">
			<div class="space-y-1">
				<h2 class="sr-only font-bold lg:not-sr-only lg:text-3xl text-gray-900 dark:text-white">{{ t('nav.settings') }}</h2>
				<p class="text-sm text-muted lg:text-base">{{ t('pages.settingsDesc') }}</p>
			</div>

			<div class="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-6">
				<ZSettingsGroup
					v-for="group in settingsGroups"
					:key="group.title"
					:title="group.title"
					:description="group.description"
					:icon="group.icon"
					:color="group.color"
					:items="group.items"
					check-staff-permissions
					compact-on-mobile
				/>
			</div>
		</div>
	</ZPagePanel>
</template>

<script lang="ts" setup>
import { UserRoles } from 'yeppi-common';
import { ICONS } from '~/utils/icons';

const { t } = useI18n();
const authStore = useAuthStore();
const canManageStaffRoles = computed(() => [UserRoles.MERCHANT_ADMIN, UserRoles.SUPER_ADMIN].some((role) => role === authStore.user?.role));

useHead({ title: () => t('pages.settingsTitle') });

const settingsGroups = computed(() => [
	...((canManageStaffRoles.value || authStore.hasCustomStaffRoles) ? [{
		title: t('staffRoles.title'),
		description: t('staffRoles.settingsDescription'),
		icon: ICONS.USER_GROUP_ROUNDED,
		color: 'blue' as const,
		items: [{ label: t('staffRoles.title'), to: '/settings/roles-permissions' }],
	}] : []),
	{
		title: t('nav.paymentSettings'),
		description: t('pages.paymentManagementDesc'),
		icon: ICONS.PAYMENT_METHODS,
		color: 'green' as const,
		items: [{ label: t('nav.paymentMethods'), to: '/settings/payment/methods' }],
	},
	{
		title: t('nav.taxSettings'),
		description: t('pages.taxManagementDesc'),
		icon: ICONS.TAX,
		color: 'blue' as const,
		items: [
			{ label: t('nav.taxCodes'), to: '/settings/taxes/codes' },
			{ label: t('nav.taxRules'), to: '/settings/taxes/rules' },
		],
	},
	{
		title: t('nav.storeProfile'),
		description: t('pages.storeProfileDesc'),
		icon: ICONS.USER_GROUP_ROUNDED,
		color: 'pink' as const,
		items: [{ label: t('nav.storeProfile'), to: '/settings/store-profile' }],
	},
	{
		title: t('nav.systemSettings'),
		description: t('pages.settingsMenuDesc'),
		icon: ICONS.SETTINGS_ROUNDED,
		color: 'slate' as const,
		items: [{ label: t('nav.systemSettings'), to: '/settings/system' }],
	},
	// {
	// 	title: t('nav.templateStudio'),
	// 	description: t('pages.templateStudioMenuDesc'),
	// 	icon: ICONS.DOCUMENT,
	// 	color: 'purple' as const,
	// 	items: [{ label: t('nav.templateStudio'), to: '/settings/templates' }],
	// },
	{
		title: t('nav.shippingSettings'),
		description: t('pages.shippingSettingsDesc'),
		icon: ICONS.ORDER,
		color: 'green' as const,
		items: [
			{ label: t('pages.shippingMethods'), to: '/settings/shipping/methods' },
			{ label: t('nav.shippingZones'), to: '/settings/shipping/zones' },
		],
	},
]);
</script>
