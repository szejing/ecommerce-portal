<script setup lang="ts">
import { PaymentStatus, getPaymentStatusColor } from 'yeppi-common';
import { useAuthStore } from '~/stores/Auth/Auth';
import type { Participant, ParticipantFilters, ParticipantsPage } from '~/utils/types/event-management';

const props = defineProps<{
	eventId: string;
	ticketTypes: { id: string; name: string }[];
	result?: ParticipantsPage | null;
	selected: Participant[];
	busy: boolean;
	failed: boolean;
	full: boolean;
	query?: Record<string, string>;
}>();
const emit = defineEmits<{ retry: []; refund: []; toggle: [Participant, boolean | 'indeterminate'] }>();
const page = defineModel<number>('page', { required: true });
const filters = defineModel<ParticipantFilters>('filters', { required: true });
const { t, d } = useI18n();
const auth = useAuthStore();
const certificateAccess = computed(() => !!auth.user && auth.canUseStaffPermission('events.view') && auth.canUseStaffPermission('events.edit'));
const certificatesEnabled = ref(false);
const certificateTickets = ref<string[]>([]);
const certificateQuery = computed(() => props.query ?? {});
watch(() => JSON.stringify(certificateQuery.value), () => {
	certificateTickets.value = [];
});
watch([certificatesEnabled, certificateAccess], ([enabled, allowed]) => {
	if (!enabled || !allowed) certificateTickets.value = [];
});
const { loading, message, exportCsv } = useEventExport(props.eventId);
const search = ref(filters.value.search);
const current = ref<Participant>();
const admission = useEventAdmissionHistory(props.eventId);
const { open, page: logPage, data: history, status, error, reload } = admission;
const summary = computed(() => {
	const { registered = 0, attended = 0 } = props.result ?? {};
	return {
		registered, attended, remaining: registered - attended,
		rate: registered ? (attended * 100 / registered).toLocaleString(undefined, { maximumFractionDigits: 1 }) + '%' : '—',
	};
});
const options = (items: string[]) => items.map(value => ({ value, label: t('participants.' + value) }));
const types = computed(() => [{ value: 'all', label: t('participants.types') }, ...props.ticketTypes.map(type => ({ value: type.id, label: type.name }))]);
const attendance = computed(() => [{ value: 'all', label: t('participants.attendance') }, ...options(['attended', 'absent'])]);
const payments = computed(() => [{ value: 'all', label: t('participants.payment') }, ...options(Object.values(PaymentStatus))]);
const order = computed(() => props.selected[0]?.order_no);
watch(() => filters.value.search, value => {
	search.value = value;
});

function toggleCertificate(id: string, checked: boolean | 'indeterminate') {
	certificateTickets.value = checked === true
		? [...new Set([...certificateTickets.value, id])]
		: certificateTickets.value.filter(ticketId => ticketId !== id);
}

function filter(key: keyof ParticipantFilters, value: string) {
	filters.value = { ...filters.value, [key]: value };
	message.value = '';
}
watch(search, (value, _, cleanup) => {
	const timer = setTimeout(() => filter('search', value.trim()), 300);
	cleanup(() => clearTimeout(timer));
});
function show(ticket: Participant) {
	current.value = ticket;
	admission.show(ticket.id);
}
</script>

<template>
	<div class="min-w-0 space-y-4">
		<dl v-if="result && !failed" class="grid grid-cols-2 gap-3 lg:grid-cols-4">
			<div v-for="(value, key) in summary" :key="key" class="rounded-lg border border-default bg-default p-4">
				<dt class="text-sm text-muted">{{ t('participants.' + key) }}</dt>
				<dd class="mt-1 text-2xl font-semibold tabular-nums">{{ value }}</dd>
			</div>
		</dl>
		<FormEventCertificates
			v-if="certificateAccess"
			:key="eventId"
			:event-id="eventId"
			:filters="certificateQuery"
			:selected="certificateTickets"
			:disabled="busy || failed || search.trim() !== filters.search"
			@enabled="certificatesEnabled = $event"
			@clear="certificateTickets = []"
		/>
		<UCard>
			<template #header>
				<div class="flex flex-wrap items-center gap-2">
					<h2 class="mr-auto font-semibold">{{ t('eventManagement.participants') }} ({{ result?.total ?? 0 }})</h2>
					<UButton v-if="full" color="error" variant="soft" :disabled="busy || !selected.length" @click="emit('refund')">{{ t('eventManagement.recordRefund') }}</UButton>
					<UButton icon="i-lucide-download" variant="outline" :loading="loading" :disabled="busy || failed || search.trim() !== filters.search || !result?.total" @click="exportCsv(query ?? {})">{{ t('participants.export') }}</UButton>
				</div>
			</template>
			<div class="mb-4 flex flex-wrap gap-2">
				<UInput v-model="search" class="min-w-44 flex-1" icon="i-lucide-search" :placeholder="t('participants.search')" :maxlength="120" />
				<USelect :model-value="filters.ticket_type_id" :items="types" :aria-label="t('participants.types')" @update:model-value="filter('ticket_type_id', $event)" />
				<USelect :model-value="filters.attendance" :items="attendance" :aria-label="t('participants.attendance')" @update:model-value="filter('attendance', $event)" />
				<USelect :model-value="filters.payment" :items="payments" :aria-label="t('participants.payment')" @update:model-value="filter('payment', $event)" />
				<USelect :model-value="filters.sort" :items="options(['newest', 'oldest', 'name', 'name_desc'])" icon="i-lucide-arrow-up-down" :aria-label="t('participants.sort')" @update:model-value="filter('sort', $event)" />
			</div>
			<UAlert v-if="message" color="error" :title="t(message)" />
			<p v-if="busy" role="status">{{ t('eventManagement.loadingTickets') }}</p>
			<UAlert v-else-if="failed" color="error" :title="t('eventManagement.ticketListFailed')">
				<template #actions><UButton @click="emit('retry')">{{ t('eventManagement.retry') }}</UButton></template>
			</UAlert>
			<p v-else-if="!result?.tickets.length" class="text-muted">{{ t('participants.empty') }}</p>
			<div v-else class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="text-muted">
						<tr>
							<th v-if="certificateAccess && certificatesEnabled" scope="col" class="px-2 py-3 font-medium">{{ t('eventCertificates.column') }}</th>
							<th v-for="key in ['participant', 'reference', 'payment', 'attendance', 'purchase']" :key="key" class="px-2 py-3 font-medium">{{ t('participants.' + key) }}</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-default">
						<tr v-for="ticket in result.tickets" :key="ticket.id" class="cursor-pointer hover:bg-muted" @click="show(ticket)">
							<td v-if="certificateAccess && certificatesEnabled" class="p-2" @click.stop>
								<UCheckbox
									data-testid="certificate-ticket"
									:model-value="certificateTickets.includes(ticket.id)"
									:aria-label="t('eventCertificates.selectTicket', { name: ticket.participant_name || ticket.id })"
									@update:model-value="toggleCertificate(ticket.id, $event)"
								/>
							</td>
							<td class="p-2">
								<div class="flex items-center gap-2">
									<div v-if="full && !ticket.refunded" @click.stop>
										<UCheckbox
											:model-value="selected.some(row => row.id === ticket.id)" :disabled="!!order && order !== ticket.order_no"
											:aria-label="t('eventManagement.selectTicket', { name: ticket.participant_name || ticket.order_no })" @update:model-value="emit('toggle', ticket, $event)"
										/>
									</div>
									<div>
										<button type="button" class="block min-h-11 min-w-11 text-left font-medium hover:underline" @click.stop="show(ticket)">{{ ticket.participant_name || '—' }}</button>
										<UBadge size="sm" variant="soft">{{ ticket.ticket_type_name }}</UBadge>
										<UBadge v-if="ticket.transferred" class="ml-1" size="sm" color="info" variant="soft">{{ t('participants.transferred') }}</UBadge>
									</div>
								</div>
							</td>
							<td class="p-2">
								<button type="button" class="block min-h-11 min-w-11 max-w-52 text-left text-xs break-all" @click.stop="show(ticket)">{{ ticket.id }}</button>
								<NuxtLink v-if="!auth.hasCustomStaffRoles" :to="`/orders/${ticket.order_no}?type=${ticket.record_type}`" class="inline-flex min-h-11 min-w-11 items-center text-primary hover:underline" @click.stop>#{{ ticket.order_no }}</NuxtLink>
								<span v-else>#{{ ticket.order_no }}</span>
							</td>
							<td class="p-2"><UBadge :color="getPaymentStatusColor(ticket.payment_status)" variant="soft">{{ t('participants.' + ticket.payment_status) }}</UBadge></td>
							<td class="p-2"><UBadge :color="ticket.first_check_in_at ? 'success' : 'neutral'" variant="soft">{{ t(ticket.first_check_in_at ? 'participants.attended' : 'participants.absent') }}</UBadge></td>
							<td class="p-2">{{ d(new Date(ticket.created_at), { dateStyle: 'medium', timeStyle: 'short' }) }}</td>
						</tr>
					</tbody>
				</table>
			</div>
			<ZPagination v-if="(result?.total ?? 0) > 20 || page > 1" v-model:page="page" :total="result?.total ?? 0" :items-per-page="20" :disabled="busy" />
		</UCard>
		<USlideover v-model:open="open" :title="t('participants.details')">
			<template #body>
				<FormEventParticipantDetails v-if="current && open" :key="current.id" :event-id="eventId" :ticket="current" :full="full" />
				<ZModalEventAdmissionHistory v-model:page="logPage" :rows="history?.history ?? []" :total="history?.total ?? 0" :busy="status === 'pending'" :failed="Boolean(error)" @retry="reload()" />
			</template>
		</USlideover>
	</div>
</template>
