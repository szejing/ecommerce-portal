<template>
	<ZPagePanel id="staff-role-create" :title="t('staffRoles.add')" back-to="/settings/roles-permissions" grow>
		<div class="mobile-form-controls container mx-auto w-full min-w-0">
			<FormStaffRoleEditor :error="saveError" @save="save" />
		</div>
		<template #footer>
			<FormStaffRoleActions :label="t('staffRoles.add')" :loading="saving" />
		</template>
	</ZPagePanel>
</template>

<script setup lang="ts">
import { getErrorResponseMessage } from 'yeppi-common';
import type { StaffRoleInput } from '~/repository/modules/staff-role/models/request/staff-role.req';

const { t } = useI18n();
const { $api } = useNuxtApp();
const saving = ref(false);
const saveError = ref('');
useHead({ title: () => t('staffRoles.add') });

async function save(input: StaffRoleInput) {
	if (saving.value) return;
	saving.value = true;
	saveError.value = '';
	try {
		await $api.staffRole.create(input);
		clearNuxtData(['staff-role-settings', 'staff-role-options']);
		await navigateTo('/settings/roles-permissions');
	} catch (error) {
		saveError.value = getErrorResponseMessage(error, t('staffRoles.saveFailed'));
	} finally {
		saving.value = false;
	}
}
</script>
