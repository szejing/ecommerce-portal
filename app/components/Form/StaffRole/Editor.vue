<template>
	<UForm id="staff-role-form" :schema="schema" :state="draft" class="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-12 lg:gap-6" @submit="submit">
		<div class="min-w-0 space-y-3 lg:col-span-9 lg:space-y-6">
			<UCard>
				<template #header>
					<h2 class="font-semibold text-highlighted">{{ t('staffRoles.details') }}</h2>
				</template>
				<div class="grid gap-4 sm:grid-cols-2">
					<UFormField name="name" :label="t('staffRoles.name')" required>
						<UInput v-model="draft.name" :maxlength="80" :disabled="readOnly" class="min-h-11 w-full" />
					</UFormField>
					<UFormField name="role_type" :label="t('staffRoles.type')" required>
						<USelect :model-value="draft.role_type" :items="roleTypes" :disabled="readOnly" class="min-h-11 w-full" @update:model-value="applyPreset" />
					</UFormField>
				</div>
			</UCard>

			<UCard>
				<template #header>
					<h2 class="font-semibold text-highlighted">{{ t('staffRoles.permissions') }}</h2>
					<p class="mt-1 text-sm text-muted">{{ t('staffRoles.permissionAvailability') }}</p>
				</template>
				<div class="grid gap-5 sm:grid-cols-2">
					<fieldset v-for="group in staffRolePermissionGroups" :key="group.label" class="space-y-2">
						<legend class="mb-2 text-sm font-semibold text-highlighted">{{ t(group.label) }}</legend>
						<UCheckbox
							v-for="permission in group.items"
							:key="permission.value"
							:model-value="draft.permissions.includes(permission.value)"
							:label="t(permission.label)"
							:disabled="readOnly || !canGrant(permission.value)"
							@update:model-value="setPermissions([permission.value], $event === true)"
						/>
						<UCheckbox
							v-if="group.full"
							:model-value="group.items.every(({ value }) => draft.permissions.includes(value))"
							:label="t('staffRoles.full')"
							:disabled="readOnly || !group.items.every(({ value }) => canGrant(value))"
							@update:model-value="setPermissions(group.items.map(({ value }) => value), $event === true)"
						/>
					</fieldset>
				</div>
			</UCard>

			<UAlert v-if="error" color="error" variant="subtle" :title="error" role="alert" />
		</div>

		<div class="lg:col-span-3">
			<UCard class="lg:sticky lg:top-4">
				<template #header>
					<div class="flex items-center gap-3">
						<UIcon :name="ICONS.CHECK_ROUNDED" class="size-8 shrink-0 text-primary" aria-hidden="true" />
						<h2 class="text-lg font-semibold text-highlighted">{{ t('staffRoles.review') }}</h2>
					</div>
				</template>
				<dl class="space-y-3 text-sm">
					<div class="flex justify-between gap-3">
						<dt class="shrink-0 text-muted">{{ t('staffRoles.name') }}</dt>
						<dd class="min-w-0 break-words text-right font-medium">{{ draft.name.trim() || t('common.notSet') }}</dd>
					</div>
					<div class="flex justify-between gap-3">
						<dt class="shrink-0 text-muted">{{ t('staffRoles.type') }}</dt>
						<dd class="text-right font-medium">{{ t('staffRoles.types.' + draft.role_type) }}</dd>
					</div>
				</dl>
				<div class="mt-4 space-y-3 border-t border-default pt-4">
					<p v-if="!review.length" class="text-sm text-muted">{{ t('staffRoles.noPermissions') }}</p>
					<details v-else>
						<summary class="cursor-pointer rounded text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary">
							{{ t('staffRoles.permissions') }}
						</summary>
						<div class="mt-2 space-y-2 pl-3">
							<div v-for="group in review" :key="group.label" class="space-y-1">
								<p class="text-sm font-medium">{{ t(group.label) }}</p>
								<ul class="space-y-1 text-sm text-muted">
									<li v-for="item in group.items" :key="item.value">{{ t(item.label) }}</li>
								</ul>
							</div>
						</div>
					</details>
				</div>
			</UCard>
		</div>
	</UForm>
</template>

<script setup lang="ts">
import type { FormSubmitEvent } from '#ui/types';
import { z } from 'zod';
import { STAFF_ROLE_TYPES, type StaffRoleInput, type StaffRoleType } from '~/repository/modules/staff-role/models/request/staff-role.req';
import type { StaffRole } from '~/repository/modules/staff-role/models/response/staff-role.resp';
import { ICONS } from '~/utils/icons';
import { staffRolePermissionGroups, staffRolePreset } from '~/utils/staff-role-permissions';

const props = defineProps<{ role?: StaffRole; error?: string; readOnly?: boolean }>();
const authStore = useAuthStore();
const canGrant = authStore.canUseStaffPermission;
const emit = defineEmits<{ save: [role: StaffRoleInput] }>();
const { t } = useI18n();

const draft = reactive<StaffRoleInput>(props.role
	? { name: props.role.name, role_type: props.role.role_type, permissions: [...props.role.permissions] }
	: { name: '', role_type: 'staff', permissions: staffRolePreset('staff').filter(canGrant) });
const roleTypes = computed(() => STAFF_ROLE_TYPES.map((value) => ({ value, label: t('staffRoles.types.' + value) })));
const schema = computed(() => z.object({
	name: z.string().trim().min(1, t('staffRoles.nameRequired')).max(80),
	role_type: z.enum(STAFF_ROLE_TYPES),
	permissions: z.array(z.string()),
}));
const review = computed(() => staffRolePermissionGroups
	.map(({ label, items }) => ({ label, items: items.filter(({ value }) => draft.permissions.includes(value)) }))
	.filter(({ items }) => items.length));

function applyPreset(value: StaffRoleType) {
	draft.role_type = value;
	draft.permissions = staffRolePreset(value).filter(canGrant);
}

function setPermissions(values: string[], selected: boolean) {
	const permissions = new Set(draft.permissions);
	for (const value of values) {
		if (selected) permissions.add(value);
		else permissions.delete(value);
	}
	draft.permissions = [...permissions];
}

function submit({ data }: FormSubmitEvent<StaffRoleInput>) {
	if (!props.readOnly) emit('save', data);
}
</script>
