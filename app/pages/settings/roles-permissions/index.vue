<template>
	<ZPagePanel id="settings-roles-permissions" :title="t('staffRoles.title')" back-to="/settings" inline-mobile-actions>
		<template v-if="canCreate" #navbar-right>
			<ZCreateButton class="hidden lg:flex" to="/settings/roles-permissions/create" :label="t('common.create')" />
			<UButton to="/settings/roles-permissions/create" color="success" :label="t('staffRoles.add')" class="min-h-11 justify-center lg:hidden" />
		</template>

		<template #toolbar>
			<div class="flex w-full min-w-0 items-end gap-2">
				<div class="min-w-0 flex-1 space-y-1.5">
					<p class="text-xs font-medium text-muted max-lg:sr-only">{{ t('components.filter.searchLabel') }}</p>
					<ZFilterSearchInput
						v-model="draftQuery"
						:placeholder="t('staffRoles.search')"
						@input="applySearch"
						@search="applySearch"
						@clear="clearSearch"
					/>
				</div>
				<UFormField :label="t('staffRoles.type')" class="hidden w-44 shrink-0 lg:block">
					<USelect v-model="roleType" :items="typeOptions" color="neutral" variant="outline" class="w-full" />
				</UFormField>
				<div class="lg:hidden">
					<ZListingFilterDrawer v-model:open="mobileFiltersOpen" :count="Number(roleType !== 'all')" @clear="draftType = 'all'" @apply="applyMobileFilters">
						<UFormField :label="t('staffRoles.type')">
							<USelect v-model="draftType" :items="typeOptions" class="min-h-11 w-full" />
						</UFormField>
					</ZListingFilterDrawer>
				</div>
				<UButton color="neutral" variant="outline" :label="t('components.filter.clear')" class="hidden lg:inline-flex" @click="clearFilters" />
				<UButton :icon="ICONS.SEARCH_ROUNDED" :label="t('components.filter.search')" class="hidden lg:inline-flex" @click="applySearch" />
			</div>
		</template>

		<div class="flex min-w-0 flex-col gap-3 lg:gap-6">
			<ZTableToolbar
				v-model="pageSize"
				:page-size-options="options_page_size"
				:page="page"
				:total="loadError ? undefined : filteredRoles.length"
				:loading="loading"
			/>
			<ZListingError v-if="loadError" :message="t('staffRoles.loadFailed')" @retry="refresh()" />
			<template v-else>
				<UTable class="hidden lg:block" :data="rows" :columns="columns" :loading="loading" @select="openRole">
					<template #role_type-cell="{ row }">
						<UBadge color="neutral" variant="subtle">{{ t('staffRoles.types.' + row.original.role_type) }}</UBadge>
					</template>
					<template #permissions-cell="{ row }">{{ row.original.permissions.length }}</template>
					<template #empty>
						<UEmpty :title="hasFilters ? t('portalMobile.noMatches') : t('staffRoles.empty')" :description="hasFilters ? t('pages.tryAdjustingFilters') : undefined" />
					</template>
				</UTable>

				<ZMobileRecordList v-slot="{ item }" :items="rows" item-key="id" :label="t('staffRoles.title')" :loading="loading"
					:empty-title="t('staffRoles.empty')" :filtered="hasFilters" record-path-prefix="/settings/roles-permissions/">
					<ZRecordLink :to="rolePath(item.id)">
						<span class="block break-words text-sm font-semibold text-highlighted">{{ item.name }}</span>
						<template #trailing>
							<UBadge color="neutral" variant="subtle">{{ t('staffRoles.types.' + item.role_type) }}</UBadge>
						</template>
					</ZRecordLink>
				</ZMobileRecordList>

				<div v-if="filteredRoles.length" class="section-pagination">
					<ZPagination v-model:page="page" :items-per-page="pageSize" :total="filteredRoles.length" :disabled="loading" />
				</div>
			</template>
		</div>
	</ZPagePanel>
</template>

<script setup lang="ts">
import type { TableColumn, TableRow } from '@nuxt/ui';
import { STAFF_ROLE_TYPES, type StaffRoleType } from '~/repository/modules/staff-role/models/request/staff-role.req';
import type { StaffRole } from '~/repository/modules/staff-role/models/response/staff-role.resp';
import { ICONS } from '~/utils/icons';
import { options_page_size } from '~/utils/options';

const { t } = useI18n();
const authStore = useAuthStore();
const canCreate = computed(() => authStore.canUseStaffPermission('settings.roles.edit'));
const { $api } = useNuxtApp();
useHead({ title: () => t('staffRoles.title') });

const { data: roles, error: loadError, refresh, status } = await useAsyncData(
	'staff-role-settings',
	async () => (await $api.staffRole.list()).roles,
	{ server: false, default: () => [] },
);
const loading = computed(() => status.value === 'idle' || status.value === 'pending');
const draftQuery = ref('');
const query = ref('');
const roleType = ref<StaffRoleType | 'all'>('all');
const draftType = ref<StaffRoleType | 'all'>('all');
const mobileFiltersOpen = ref(false);
const page = ref(1);
const pageSize = ref(15);
const typeOptions = computed(() => [
	{ label: t('options.all'), value: 'all' as const },
	...STAFF_ROLE_TYPES.map((value) => ({ label: t('staffRoles.types.' + value), value })),
]);
const hasFilters = computed(() => Boolean(query.value || roleType.value !== 'all'));
const filteredRoles = computed(() => roles.value.filter((role) =>
	(roleType.value === 'all' || role.role_type === roleType.value) &&
	role.name.toLocaleLowerCase().includes(query.value),
));
const rows = computed(() => filteredRoles.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));
const columns = computed<TableColumn<StaffRole>[]>(() => [
	{ accessorKey: 'name', header: t('staffRoles.name') },
	{ accessorKey: 'role_type', header: t('staffRoles.type') },
	{ accessorKey: 'permissions', header: t('staffRoles.permissions') },
]);

watch([roleType, pageSize], () => { page.value = 1; });
watch(mobileFiltersOpen, (open) => {
	if (open) draftType.value = roleType.value;
});
watch(filteredRoles, (items) => {
	page.value = Math.min(page.value, Math.max(1, Math.ceil(items.length / pageSize.value)));
});

function applySearch() {
	query.value = draftQuery.value.trim().toLocaleLowerCase();
	page.value = 1;
}

function clearSearch() {
	draftQuery.value = '';
	applySearch();
}

function clearFilters() {
	roleType.value = 'all';
	clearSearch();
}

function applyMobileFilters() {
	roleType.value = draftType.value;
	mobileFiltersOpen.value = false;
}

function rolePath(id: string) {
	return '/settings/roles-permissions/' + encodeURIComponent(id);
}

function openRole(_event: Event, row: TableRow<StaffRole>) {
	void navigateTo(rolePath(row.original.id));
}
</script>
