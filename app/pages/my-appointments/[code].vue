<template>
	<ZPagePanel id="my-appointment" :title="t('staffRoles.myAppointments')" back-to="/my-appointments">
		<div class="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-6">
			<UAlert v-if="!authStore.canViewOwnAppointments" color="neutral" variant="subtle" :title="t('staffRoles.noAppointmentAccess')" />
			<UAlert v-else-if="error" color="error" variant="subtle" :title="t('staffRoles.appointmentUnavailable')" />
			<USkeleton v-else-if="status === 'pending'" class="h-32 w-full" />
			<UCard v-else-if="appointment">
				<template #header>
					<div class="flex flex-wrap items-start justify-between gap-2">
						<div>
							<h2 class="font-semibold text-highlighted">{{ appointment.appt_desc || appointment.code }}</h2>
							<p class="text-sm text-muted">#{{ appointment.code }}</p>
						</div>
						<UBadge :color="getAppointmentStatusColor(appointment.status)" variant="subtle">
							{{ getAppointmentStatusLabel(t, appointment.status) }}
						</UBadge>
					</div>
				</template>
				<dl class="grid gap-4 sm:grid-cols-2">
					<div>
						<dt class="text-sm text-muted">{{ t('components.zModal.appointmentStartDate') }}</dt>
						<dd>{{ formatDate(appointment.start_date_time) }}</dd>
					</div>
					<div v-if="appointment.end_date_time">
						<dt class="text-sm text-muted">{{ t('components.zModal.appointmentEndDate') }}</dt>
						<dd>{{ formatDate(appointment.end_date_time) }}</dd>
					</div>
					<div v-if="appointment.customer_name">
						<dt class="text-sm text-muted">{{ t('components.orderDetail.customerInformation') }}</dt>
						<dd>{{ appointment.customer_name }}</dd>
					</div>
					<div v-if="customerPhone">
						<dt class="text-sm text-muted">{{ t('components.crmUserForm.phone') }}</dt>
						<dd><a :href="`tel:${customerPhone}`" class="text-primary hover:underline">{{ customerPhone }}</a></dd>
					</div>
				</dl>
			</UCard>
		</div>
	</ZPagePanel>
</template>

<script lang="ts" setup>
import { getAppointmentStatusColor, getAppointmentStatusLabel } from '~/utils/options';
import type { MyAppointment } from '~/repository/modules/appointment/appointment';

const { t, locale } = useI18n();
const { $api } = useNuxtApp();
const route = useRoute();
const authStore = useAuthStore();
const code = computed(() => String(route.params.code));

useHead({ title: () => t('staffRoles.myAppointments') });

const { data, status, error } = await useLazyAsyncData<{ appointment: MyAppointment | null }>(
	computed(() => `my-appointment:${code.value}`),
	() => (authStore.canViewOwnAppointments ? $api.appointment.getMineByCode(code.value) : Promise.resolve({ appointment: null })),
	{ server: false, watch: [() => authStore.canViewOwnAppointments] },
);

const appointment = computed(() => data.value?.appointment);
const customerPhone = computed(() => {
	if (!appointment.value?.customer_phone) return '';
	const dialCode = appointment.value.customer_dial_code;
	return dialCode ? `+${dialCode.replace(/^\+/, '')}${appointment.value.customer_phone}` : appointment.value.customer_phone;
});
const formatDate = (value: string) =>
	new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(value));
</script>
