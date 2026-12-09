<template>
	<ZPagePanel id="settings-roles-permissions" :title="t('staffRoles.title')" back-to="/settings">
		<template #navbar-right>
			<UButton v-if="!draft" :icon="ICONS.ADDITIONAL" :label="t('staffRoles.add')" @click="openForm()" />
		</template>

		<div class="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
			<UCard v-if="draft">
				<template #header>
					<h2 class="font-semibold text-highlighted">{{ t(editingId ? 'staffRoles.edit' : 'staffRoles.add') }}</h2>
				</template>

				<UForm :schema="schema" :state="draft" class="space-y-4" @submit="save">
					<UFormField name="name" :label="t('staffRoles.name')" required>
						<UInput v-model="draft.name" :maxlength="80" class="w-full" autofocus />
					</UFormField>
					<UFormField name="role_type" :label="t('staffRoles.type')" :help="t('staffRoles.typeHelp')">
						<USelect v-model="draft.role_type" :items="roleTypes" :disabled="!!editingId" class="w-full" />
					</UFormField>
					<fieldset class="space-y-2">
						<legend class="text-sm font-medium">{{ t('nav.appointments') }}</legend>
						<UCheckbox
							:model-value="draft.permissions.includes(VIEW_OWN_APPOINTMENTS)"
							:label="t('staffRoles.viewOwn')"
							@update:model-value="draft.permissions = $event === true ? [VIEW_OWN_APPOINTMENTS] : []"
						/>
					</fieldset>

					<UAlert v-if="saveError" color="error" variant="subtle" :title="saveError" role="alert" />
					<div class="flex flex-wrap justify-end gap-2">
						<UButton type="button" color="neutral" variant="ghost" :disabled="saving" :label="t('common.cancel')" @click="draft = null" />
						<UButton type="submit" :loading="saving" :label="t('common.save')" />
					</div>
				</UForm>
			</UCard>

			<UAlert v-if="error" color="error" variant="subtle" :title="t('staffRoles.loadFailed')">
				<template #actions>
					<UButton color="neutral" variant="ghost" :label="t('staffRoles.retry')" @click="refresh()" />
				</template>
			</UAlert>
			<USkeleton v-else-if="status === 'pending'" class="h-20 w-full" />
			<UCard v-else-if="roles.length" :ui="{ body: 'p-0 sm:p-0' }">
				<ul class="divide-y divide-default">
					<li v-for="role in roles" :key="role.id" class="flex items-center justify-between gap-3 px-4 py-3">
						<div class="min-w-0 space-y-1">
							<p class="break-words font-medium text-highlighted">{{ role.name }}</p>
							<UBadge color="neutral" variant="subtle">{{ t(`staffRoles.types.${role.role_type}`) }}</UBadge>
						</div>
						<UButton
							color="neutral"
							variant="ghost"
							:aria-label="t('staffRoles.editNamed', { name: role.name })"
							:label="t('staffRoles.editAction')"
							:disabled="saving"
							@click="openForm(role)"
						/>
					</li>
				</ul>
			</UCard>
			<UCard v-else>
				<p class="text-sm text-muted">{{ t('staffRoles.empty') }}</p>
			</UCard>
		</div>
	</ZPagePanel>
</template>

<script lang="ts" setup>
import { getErrorResponseMessage, UserRoles } from 'yeppi-common';
import { z } from 'zod';
import { VIEW_OWN_APPOINTMENTS } from '~/repository/modules/staff-role/staff-role';
import type { StaffRoleInput } from '~/repository/modules/staff-role/models/request/staff-role.req';
import type { StaffRole } from '~/repository/modules/staff-role/models/response/staff-role.resp';
import { ICONS } from '~/utils/icons';

const { t } = useI18n();
const { $api } = useNuxtApp();
const authStore = useAuthStore();

if (![UserRoles.MERCHANT_ADMIN, UserRoles.SUPER_ADMIN].some((role) => role === authStore.user?.role)) {
	throw createError({ statusCode: 403, statusMessage: 'Forbidden' });
}

useHead({ title: () => t('staffRoles.title') });
const { data: roles, error, status, refresh } = await useAsyncData(
	'staff-role-settings',
	async () => (await $api.staffRole.list()).roles,
	{ server: false, default: () => [] },
);

const roleTypes = computed(() => [
	{ label: t('staffRoles.types.standard'), value: 'standard' as const },
	{ label: t('staffRoles.types.service_provider'), value: 'service_provider' as const },
]);
const schema = computed(() => z.object({
	name: z.string().trim().min(1, t('staffRoles.nameRequired')).max(80),
	role_type: z.enum(['standard', 'service_provider']),
	permissions: z.array(z.string()),
}));
const editingId = ref<string>();
const draft = ref<StaffRoleInput | null>(null);
const saving = ref(false);
const saveError = ref('');

function openForm(role?: StaffRole) {
	editingId.value = role?.id;
	draft.value = role
		? { name: role.name, role_type: role.role_type, permissions: [...role.permissions] }
		: { name: '', role_type: 'standard', permissions: [] };
	saveError.value = '';
}

async function save() {
	if (!draft.value || saving.value) return;
	saving.value = true;
	saveError.value = '';
	try {
		const body = { ...draft.value, name: draft.value.name.trim() };
		if (editingId.value) await $api.staffRole.update(editingId.value, body);
		else await $api.staffRole.create(body);
		draft.value = null;
		await refresh();
	} catch (error) {
		saveError.value = getErrorResponseMessage(error, t('staffRoles.saveFailed'));
	} finally {
		saving.value = false;
	}
}
</script>
