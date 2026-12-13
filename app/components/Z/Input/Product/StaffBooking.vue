<template>
	<fieldset class="min-w-0 space-y-3">
		<legend class="mb-3 text-sm font-semibold text-highlighted">{{ t('staffRoles.booking') }}</legend>
		<UFormField :label="t('staffRoles.providerRole')" :help="t('staffRoles.providerRoleHelp')" :error="roleError ? t('staffRoles.loadFailed') : undefined">
			<USelect
				:model-value="modelValue?.role_id || 'none'"
				:items="roleItems"
				:loading="roleStatus === 'pending'"
				:disabled="!!roleError"
				variant="formTrigger"
				@update:model-value="setRole"
			/>
		</UFormField>
		<UButton v-if="roleError" :label="t('staffRoles.retry')" color="neutral" variant="ghost" @click="refreshRoles()" />
		<template v-if="modelValue">
			<UCheckbox
				:model-value="modelValue.required"
				:label="t('staffRoles.requireStaffChoice')"
				:description="t('staffRoles.requireStaffChoiceHelp')"
				@update:model-value="update({ required: $event === true })"
			/>
			<UAlert v-if="memberError" :title="memberError" color="error" variant="subtle">
				<template #actions><UButton color="neutral" variant="ghost" :label="t('staffRoles.retry')" @click="loadMembers()" /></template>
			</UAlert>
			<USkeleton v-else-if="loadingMembers" class="h-12 w-full" />
			<template v-else-if="members.length">
				<UFormField :label="t('staffRoles.exclusions')" :help="t('staffRoles.exclusionsHelp')">
					<USelect
						multiple
						:model-value="modelValue.excluded_staff_ids ?? []"
						:items="staffItems"
						:placeholder="t('staffRoles.selectExclusions')"
						variant="formTrigger"
						:ui="{ value: 'flex min-w-0 flex-wrap gap-1.5 whitespace-normal text-left' }"
						@update:model-value="update({ excluded_staff_ids: $event })"
					>
						<template #default="{ item }">
							<template v-if="item.length">
								<UBadge
									v-for="staff in item"
									:key="staff.value"
									color="neutral"
									variant="outline"
									class="max-w-full bg-muted font-medium whitespace-normal wrap-break-word"
								>
									{{ staff.label }}
								</UBadge>
							</template>
							<span v-else class="text-dimmed">{{ t('staffRoles.selectExclusions') }}</span>
						</template>
					</USelect>
				</UFormField>
				<div v-if="!modelValue.required && rankedMembers.length" class="space-y-2">
					<p class="text-sm font-medium">{{ t('staffRoles.priority') }}</p>
					<p class="text-sm text-muted">{{ t('staffRoles.priorityHelp') }}</p>
					<ol class="divide-y divide-default rounded-md border border-default">
						<li v-for="(member, index) in rankedMembers" :key="member.id" class="flex items-center gap-2 p-2">
							<span class="w-6 shrink-0 text-right text-sm tabular-nums text-muted">{{ index + 1 }}.</span>
							<span class="min-w-0 flex-1 break-words">{{ member.name }}</span>
							<UButton
								type="button"
								color="neutral"
								variant="ghost"
								icon="i-lucide-chevron-up"
								class="min-h-11 min-w-11 justify-center"
								:disabled="index === 0"
								:aria-label="t('staffRoles.moveUp', { name: member.name })"
								@click="move(index, -1)"
							/>
							<UButton
								type="button"
								color="neutral"
								variant="ghost"
								icon="i-lucide-chevron-down"
								class="min-h-11 min-w-11 justify-center"
								:disabled="index === rankedMembers.length - 1"
								:aria-label="t('staffRoles.moveDown', { name: member.name })"
								@click="move(index, 1)"
							/>
						</li>
					</ol>
				</div>
			</template>
			<p v-else class="text-sm text-muted">{{ t('staffRoles.noMembers') }}</p>
		</template>
	</fieldset>
</template>

<script lang="ts" setup>
import type { StaffBooking } from '~/utils/types/staff-booking';
import type { StaffRoleMember } from '~/repository/modules/staff-role/models/response/staff-role.resp';

const props = defineProps<{ modelValue?: StaffBooking | null }>();
const emit = defineEmits<{ 'update:modelValue': [value: StaffBooking | null] }>();
const { t } = useI18n();
const { $api } = useNuxtApp();
const { data: roles, status: roleStatus, error: roleError, refresh: refreshRoles } = await useLazyAsyncData(
	'staff-role-options',
	async () => (await $api.staffRole.list()).roles,
	{ server: false, default: () => [] },
);
const roleItems = computed(() => [
	{ label: t('staffRoles.noProviderRole'), value: 'none' },
	...roles.value.filter(({ role_type }) => role_type === 'service_provider').map(({ id, name }) => ({ label: name, value: id })),
]);
const members = ref<StaffRoleMember[]>([]);
const staffItems = computed(() => members.value.map(({ id, name }) => ({ label: name, value: id })));
const loadingMembers = ref(false);
const memberError = ref('');
let memberGeneration = 0;

async function loadMembers() {
	const request = ++memberGeneration;
	const roleId = props.modelValue?.role_id;
	members.value = [];
	memberError.value = '';
	loadingMembers.value = !!roleId && import.meta.client;
	if (!roleId || !import.meta.client) return;

	try {
		const response = await $api.staffRole.members(roleId);
		if (request === memberGeneration) members.value = response.members;
	} catch {
		if (request === memberGeneration) memberError.value = t('staffRoles.membersLoadFailed');
	} finally {
		if (request === memberGeneration) loadingMembers.value = false;
	}
}

watch(() => props.modelValue?.role_id, loadMembers);
onMounted(loadMembers);

const rankedMembers = computed(() => {
	const excluded = new Set(props.modelValue?.excluded_staff_ids);
	const eligible = members.value.filter(({ id }) => !excluded.has(id));
	const storedOrder = props.modelValue?.priority_staff_ids ?? [];
	const ordered = storedOrder.flatMap((id) => eligible.find((member) => member.id === id) ?? []);
	const rankedIds = new Set(storedOrder);
	return [...ordered, ...eligible.filter(({ id }) => !rankedIds.has(id))];
});

function setRole(role: string) {
	emit('update:modelValue', role === 'none' ? null : { role_id: role, required: true, excluded_staff_ids: [], priority_staff_ids: [] });
}

function update(patch: Partial<StaffBooking>) {
	if (props.modelValue) emit('update:modelValue', { ...props.modelValue, ...patch });
}

function move(index: number, delta: -1 | 1) {
	const ids = rankedMembers.value.map(({ id }) => id);
	const current = ids[index];
	const other = ids[index + delta];
	if (!current || !other) return;
	ids[index] = other;
	ids[index + delta] = current;
	update({ priority_staff_ids: ids });
}
</script>
