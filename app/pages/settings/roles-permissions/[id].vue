<template>
	<ZPagePanel id="staff-role-edit" :title="title" back-to="/settings/roles-permissions" grow>
		<div class="mobile-form-controls container mx-auto w-full min-w-0">
			<ZListingError v-if="error" :message="t('staffRoles.loadFailed')" @retry="refresh()" />
			<FormStaffRoleEditor v-else-if="role" :key="role.id" :role="role" :error="saveError" :read-only="!canSave" @save="save" />
			<USkeleton v-else class="h-36 w-full" />
		</div>
		<template v-if="role && (canSave || canDelete)" #footer>
			<FormStaffRoleActions :label="t('common.save')" :loading="saving" :show-save="canSave" :show-delete="canDelete" :deleting="deleting" @remove="confirmRemove" />
		</template>
	</ZPagePanel>
</template>

<script setup lang="ts">
import { getErrorResponseMessage } from 'yeppi-common';
import { ZModalConfirmation } from '#components';
import type { StaffRoleInput } from '~/repository/modules/staff-role/models/request/staff-role.req';

const { t } = useI18n();
const { $api } = useNuxtApp();
const route = useRoute();
const authStore = useAuthStore();
const overlay = useOverlay();
const id = computed(() => String(route.params.id));
const { data: role, error, refresh } = await useAsyncData(
	computed(() => 'staff-role:' + id.value),
	async () => (await $api.staffRole.get(id.value)).role,
	{ server: false },
);
const title = computed(() => role.value?.name || t('staffRoles.edit'));
const canManage = computed(() => role.value && (
	!authStore.hasCustomStaffRoles ||
	(!authStore.user?.staff_role_ids?.includes(role.value.id) && role.value.permissions.every(authStore.canUseStaffPermission))
));
const canSave = computed(() => Boolean(canManage.value) && authStore.canUseStaffPermission('settings.roles.edit'));
const canDelete = computed(() => Boolean(canManage.value) && authStore.canUseStaffPermission('settings.roles.delete'));
const saving = ref(false);
const deleting = ref(false);
const saveError = ref('');
useHead({ title });

async function save(input: StaffRoleInput) {
	if (saving.value || !canSave.value) return;
	saving.value = true;
	saveError.value = '';
	try {
		await $api.staffRole.update(id.value, input);
		clearNuxtData(['staff-role-settings', 'staff-role-options', 'staff-role:' + id.value]);
		await navigateTo('/settings/roles-permissions');
	} catch (error) {
		saveError.value = getErrorResponseMessage(error, t('staffRoles.saveFailed'));
	} finally {
		saving.value = false;
	}
}

function confirmRemove() {
	if (!canDelete.value || deleting.value) return;
	const modal = overlay.create(ZModalConfirmation, {
		props: {
			message: t('staffRoles.confirmDelete'),
			action: 'delete',
			onConfirm: async () => {
				deleting.value = true;
				saveError.value = '';
				try {
					await $api.staffRole.remove(id.value);
					clearNuxtData(['staff-role-settings', 'staff-role-options']);
					await navigateTo('/settings/roles-permissions');
				} catch (error) {
					saveError.value = getErrorResponseMessage(error, t('staffRoles.deleteFailed'));
				} finally {
					deleting.value = false;
					modal.close();
				}
			},
			onCancel: () => { modal.close(); },
		},
	});
	modal.open();
}
</script>
