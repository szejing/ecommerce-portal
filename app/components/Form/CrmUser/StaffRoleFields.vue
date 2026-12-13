<template>
	<UFormField name="staff_role_id" :label="t('staffRoles.title')" :error="error ? t('staffRoles.loadFailed') : undefined">
		<USelect
			:model-value="roleId ?? 'none'"
			:items="items"
			:loading="status === 'pending'"
			:disabled="!!error"
			class="w-full"
			@update:model-value="selectRole"
		/>
	</UFormField>
	<UFormField v-if="isProvider" name="booking_start_date" :label="t('staffRoles.bookingStartDate')" required>
		<UInput
			:model-value="startDate"
			type="date"
			class="w-full"
			@update:model-value="(value) => emit('update:startDate', String(value || '') || undefined)"
		/>
	</UFormField>
</template>

<script lang="ts" setup>
const props = defineProps<{ roleId?: string | null; startDate?: string }>();
const emit = defineEmits<{
	'update:roleId': [id: string | null];
	'update:startDate': [date?: string];
}>();

const { t } = useI18n();
const { $api } = useNuxtApp();
const { data: roles, error, status } = await useLazyAsyncData(
	'staff-role-options',
	async () => (await $api.staffRole.list()).roles,
	{ server: false, default: () => [] },
);

const items = computed(() => [
	{ label: t('staffRoles.noCustomRole'), value: 'none' },
	...roles.value.map(({ id, name }) => ({ label: name, value: id })),
]);
const isProvider = computed(() => roles.value.some(({ id, role_type }) => id === props.roleId && role_type === 'service_provider'));

function selectRole(id: string) {
	emit('update:roleId', id === 'none' ? null : id);
	const isServiceProvider = roles.value.some((role) => role.id === id && role.role_type === 'service_provider');
	// Match the current merchant calendar used for appointments.
	const tomorrow = new Date(Date.now() + 86_400_000);
	const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(tomorrow);
	emit(
		'update:startDate',
		isServiceProvider ? parts.filter(({ type }) => type === 'year' || type === 'month' || type === 'day').map(({ value }) => value).join('-') : undefined,
	);
}
</script>
