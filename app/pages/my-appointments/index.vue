<template>
	<ZPagePanel id="my-appointments" :title="t('staffRoles.myAppointments')">
		<div class="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
			<UAlert v-if="!authStore.canViewOwnAppointments" color="neutral" variant="subtle" :title="t('staffRoles.noAppointmentAccess')" />
			<UAlert v-else-if="error" color="error" variant="subtle" :title="t('staffRoles.appointmentsLoadFailed')">
				<template #actions>
					<UButton color="neutral" variant="ghost" :label="t('staffRoles.retry')" @click="refresh()" />
				</template>
			</UAlert>
			<USkeleton v-else-if="status === 'pending'" class="h-20 w-full" />
			<template v-else-if="data?.appointments.length">
				<UCard :ui="{ body: 'p-0 sm:p-0' }">
					<ul class="divide-y divide-default">
						<li v-for="entry in data.appointments" :key="entry.code">
							<NuxtLink
								:to="`/my-appointments/${encodeURIComponent(entry.code)}`"
								class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 p-4 hover:bg-elevated/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
							>
								<div class="min-w-0">
									<p class="break-words font-medium text-highlighted">{{ entry.appt_desc || entry.code }}</p>
									<p class="text-sm text-muted">{{ formatDate(entry.start_date_time) }}</p>
								</div>
								<UBadge :color="getAppointmentStatusColor(entry.status)" variant="subtle">
									{{ getAppointmentStatusLabel(t, entry.status) }}
								</UBadge>
							</NuxtLink>
						</li>
					</ul>
				</UCard>
				<UPagination v-if="data.total > pageSize" v-model:page="page" :total="data.total" :items-per-page="pageSize" />
			</template>
			<UCard v-else>
				<p class="text-sm text-muted">{{ t('staffRoles.noAppointments') }}</p>
			</UCard>
		</div>
	</ZPagePanel>
</template>

<script lang="ts" setup>
import { getAppointmentStatusColor, getAppointmentStatusLabel } from '~/utils/options';

const { t, locale } = useI18n();
const { $api } = useNuxtApp();
const authStore = useAuthStore();
const pageSize = 25;
const page = ref(1);

useHead({ title: () => t('staffRoles.myAppointments') });

const { data, error, status, refresh } = await useLazyAsyncData(
	'my-appointments',
	async () => {
		if (!authStore.canViewOwnAppointments) return { appointments: [], total: 0 };
		return $api.appointment.getMine({ limit: pageSize, offset: (page.value - 1) * pageSize });
	},
	{ server: false, watch: [page, () => authStore.canViewOwnAppointments] },
);

const formatDate = (value: string) =>
	new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(value));
</script>
