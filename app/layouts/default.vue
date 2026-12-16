<template>
	<UDashboardGroup>
		<UDashboardSidebar
			id="default"
			v-model:open="showSidebar"
			collapsible
			resizable
			class="bg-elevated/25"
			:ui="{ footer: 'px-2 lg:border-t lg:border-default' }"
		>
			<template #header="{ collapsed }">
				<SidebarHeader :collapsed="collapsed" />
				<!-- <UDashboardSidebarCollapse class="hidden lg:flex" /> -->
			</template>

			<!-- Grouped Navigation Sections: render on client to avoid hydration mismatch and initial flash -->
			<template #default="{ collapsed }">
				<ClientOnly>
					<template v-for="nav in displayedNavigations" :key="`${nav.label}-${route.path}`">
						<UNavigationMenu
							:collapsed="collapsed"
							:items="navItemsWithOpen(nav.links)"
							orientation="vertical"
							type="multiple"
							:ui="{
								content: 'overflow-hidden data-[state=open]:animate-nav-accordion-down data-[state=closed]:animate-nav-accordion-up',
							}"
						>
							<template #item-label="{ item }">
								<ULink v-if="item.to" :to="item.to" class="block size-full" @click="(e: MouseEvent) => onNavItemLabelClick(e, item)">
									{{ t(String(item?.label ?? '')) }}
								</ULink>
								<template v-else>
									{{ t(String(item?.label ?? '')) }}
								</template>
							</template>
						</UNavigationMenu>
					</template>
					<template #fallback>
						<div class="min-h-50 space-y-2 px-2 py-2" aria-hidden="true">
							<template v-for="i in 8" :key="i">
								<div class="flex items-center gap-3 rounded-md px-2 py-2.5">
									<USkeleton class="h-5 w-5 shrink-0 rounded" />
									<USkeleton class="h-4 flex-1 max-w-35" />
								</div>
							</template>
						</div>
					</template>
				</ClientOnly>
			</template>

			<template #footer="{ collapsed }">
				<ZUserMenu :collapsed="collapsed" />
			</template>
		</UDashboardSidebar>
		<div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
			<div
				v-if="isStoreHidden && !authStore.hasCustomStaffRoles"
				class="flex w-full shrink-0 flex-wrap items-center justify-center gap-x-2 gap-y-1 bg-red-600 px-4 py-2.5 text-center text-sm font-medium text-white"
				role="status"
			>
				<span>{{ t('pages.storeProfilePage.storeDisabledBanner', { platform: platformName }) }}</span>
				<UButton
					type="button"
					variant="link"
					size="sm"
					class="p-0 text-white underline underline-offset-2 font-semibold hover:text-white/90 disabled:opacity-70"
					:loading="merchantInfoStore.updating"
					:disabled="merchantInfoStore.updating"
					@click="onEnableStore"
				>
					{{ t('pages.storeProfilePage.enableStoreNow') }}
				</UButton>
			</div>
			<!-- Last child is the page panel (loading indicator may also slot in). Override min-h-svh so the banner does not clip footers. -->
			<div class="flex min-h-0 flex-1 flex-col overflow-hidden *:last:h-full *:last:max-h-full *:last:min-h-0">
				<slot />
			</div>
		</div>
		<ZModalPlatformAnnouncement v-if="!authStore.hasCustomStaffRoles" />
	</UDashboardGroup>
</template>

<script lang="ts" setup>
import { canOpenStaffPortalPath } from '~/utils/staff-portal-routes';

const { t } = useI18n();
const { platformName } = usePlatformShell();
const route = useRoute();
const appUiStore = useAppUiStore();
const merchantInfoStore = useMerchantInfoStore();
const { navigations, showSidebar } = storeToRefs(appUiStore);
const authStore = useAuthStore();
const canManageSponsors = useCanManageSponsors();
const displayedNavigations = computed(() => {
	if (!authStore.hasCustomStaffRoles) {
		return navigations.value.map(group => ({
			...group,
			links: group.links.map(link => link.value === 'events' && !canManageSponsors.value
				? { ...link, children: link.children?.filter(child => child.to !== '/events/sponsors') }
				: link),
		}));
	}
	const has = authStore.canUseStaffPermission;
	const links = [
		...(has('events.view') && canManageSponsors.value
			? navigations.value.flatMap(group => group.links.filter(link => link.value === 'events'))
			: []),
		...(authStore.canViewOwnAppointments ? [{ label: 'staffRoles.myAppointments', icon: ICONS.CALENDAR, to: '/my-appointments' }] : []),
		...[
			{ label: 'nav.settings', icon: ICONS.SETTINGS_ROUNDED, to: '/settings' },
			{ label: 'nav.marketing', icon: ICONS.SPARKLES, to: '/marketing' },
		].filter(({ to }) => canOpenStaffPortalPath(to, has)),
	];
	return links.length ? [{ label: 'nav.main', links }] : [];
});
const { isStoreHidden } = storeToRefs(merchantInfoStore);
const onEnableStore = async () => {
	try {
		await merchantInfoStore.setHideStore(false);
	} catch {
		// notification handled in store
	}
};

const pathMatchesLink = (path: string, link: { to?: string; children?: unknown[] }): boolean => {
	if (!link.to || typeof link.to !== 'string') return false;
	const to = link.to === '/' ? '/' : link.to.replace(/\/$/, '');
	return path === to || (to !== '/' && path.startsWith(to + '/'));
};

const navItemsWithOpen = (links: Array<Record<string, unknown>>): Array<Record<string, unknown>> => {
	const path = route.path;
	return links.map((link) => ({
		...link,
		defaultOpen: !!(Array.isArray(link.children) && link.children.length && pathMatchesLink(path, link as { to?: string; children?: unknown[] })),
	}));
};

const onNavItemLabelClick = (e: MouseEvent, item: Record<string, unknown>) => {
	if (Array.isArray(item.children) && item.children.length) {
		e.stopPropagation();
	}
};
</script>
