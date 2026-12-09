<template>
	<section class="space-y-2 rounded-lg border border-default p-3">
		<UFormField :label="t('staffRoles.assignedStaff')" :error="failure || undefined">
			<div class="flex flex-wrap items-center gap-2">
				<USelectMenu
					v-model="staffId"
					:items="items"
					value-key="value"
					:loading="loading"
					:placeholder="t('staffRoles.selectProvider')"
					:disabled="saving"
					class="min-w-0 flex-1"
				/>
				<UButton
					type="button"
					color="neutral"
					variant="outline"
					:label="t('staffRoles.assign')"
					:disabled="!staffId || staffId === appointment.assigned_staff_id || loading"
					:loading="saving"
					@click="assign"
				/>
			</div>
		</UFormField>
		<UButton v-if="loadFailed" color="neutral" variant="ghost" :label="t('staffRoles.retry')" @click="load" />
		<p v-else-if="!items.length && !loading" class="text-sm text-muted">{{ t('staffRoles.noMembers') }}</p>
	</section>
</template>

<script lang="ts" setup>
import { getErrorResponseMessage } from 'yeppi-common';
import type { StaffBooking } from '~/repository/modules/staff-role/staff-role';
import type { Appointment } from '~/utils/types/appointment';

const props = defineProps<{ appointment: Appointment }>();
const emit = defineEmits<{ assigned: [appointment: Appointment] }>();
const { t } = useI18n();
const { $api } = useNuxtApp();
const staffId = ref(props.appointment.assigned_staff_id);
const items = ref<Array<{ label: string; value: string }>>([]);
const loading = ref(false);
const loadFailed = ref(false);
const saving = ref(false);
const failure = ref('');

async function load() {
	if (loading.value) return;
	loading.value = true;
	loadFailed.value = false;
	failure.value = '';
	try {
		const productCode = props.appointment.staff_booking_product_code;
		const product = productCode ? (await $api.product.getSingle(productCode)).product : undefined;
		const config = product?.metadata?.staff_booking as StaffBooking | undefined;
		if (config?.role_id) {
			const response = await $api.staffRole.members(config.role_id);
			const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(props.appointment.start_date_time));
			items.value = response.members
				.filter(({ id, effective_from }) => effective_from.slice(0, 10) <= date && !config.excluded_staff_ids.includes(id))
				.map(({ id, name }) => ({ label: name, value: id }));
		} else {
			const pageSize = 100;
			const staff: typeof items.value = [];
			for (let offset = 0; ; offset += pageSize) {
				const response = await $api.crmUser.getMany({ $top: pageSize, $skip: offset, $orderby: 'id asc', $filter: 'is_active eq true' });
				const users = response.data ?? response.value ?? [];
				staff.push(...users.map(({ id, name, email_address }) => ({ label: name || email_address, value: id })));
				if (users.length < pageSize) break;
			}
			items.value = staff;
		}
		const current = props.appointment.assigned_staff_id;
		if (current && !items.value.some(({ value }) => value === current)) {
			const { user } = await $api.crmUser.getSingle(current);
			items.value = [{ label: user.name, value: current }, ...items.value];
		}
	} catch (error) {
		loadFailed.value = true;
		failure.value = getErrorResponseMessage(error, t('staffRoles.membersLoadFailed'));
	} finally {
		loading.value = false;
	}
}

async function assign() {
	if (!staffId.value || saving.value) return;
	saving.value = true;
	failure.value = '';
	try {
		const { appointment } = await $api.appointment.assignStaff(props.appointment.code, staffId.value);
		emit('assigned', appointment);
	} catch (error) {
		failure.value = getErrorResponseMessage(error, t('staffRoles.assignmentFailed'));
	} finally {
		saving.value = false;
	}
}

onMounted(load);
</script>
