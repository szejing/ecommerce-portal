<script setup lang="ts">
import type { Participant } from '~/utils/types/event-management';
import { useAuthStore } from '~/stores/Auth/Auth';

const props = defineProps<{ eventId: string; ticket: Participant; full: boolean }>();
const { t } = useI18n();
const auth = useAuthStore();
const { canEdit } = useEventPermissions();
const { $api } = useNuxtApp();
const sending = ref(false);
const canResend = ref(false);
onMounted(async () => {
	if (!auth.hasCustomStaffRoles || !canEdit.value) return;
	try {
		const delivery = await $api.order.getTicketDelivery(props.ticket.order_no);
		canResend.value = delivery.can_resend;
	} catch {
		canResend.value = false;
	}
});
const deliveryMessage = ref('');
const documents = ref<Record<string, string>>();
const loading = ref(false);
const failed = ref(false);

async function loadDocuments() {
	if (!props.full || loading.value) return;
	loading.value = true;
	failed.value = false;
	try {
		documents.value = await $fetch<Record<string, string>>(`/merchant/events/${props.eventId}/tickets/${props.ticket.id}/documents`);
	} catch {
		failed.value = true;
	} finally {
		loading.value = false;
	}
}

async function resend() {
	if (sending.value || !canEdit.value || !canResend.value) return;
	sending.value = true;
	try {
		const result = await $api.order.resendTickets(props.ticket.order_no, { request_id: crypto.randomUUID() });
		canResend.value = result.can_resend;
		deliveryMessage.value = ['sent', 'pending', 'sending'].includes(result.status) ? 'sent' : 'sendFailed';
	} catch {
		deliveryMessage.value = 'sendFailed';
	} finally {
		sending.value = false;
	}
}
</script>

<template>
	<div class="mb-5 space-y-5 border-b border-default pb-5 text-sm wrap-anywhere">
		<section>
			<h3 class="font-semibold">{{ ticket.ticket_type_name }} · #{{ ticket.order_no }}</h3>
			<p class="text-muted">{{ ticket.id }}</p>
			<UBadge v-if="ticket.transferred" variant="soft" color="info">{{ t('participants.transferred') }}</UBadge>
		</section>
		<section>
			<h3 class="font-semibold">{{ t('participants.participant') }}</h3>
			<p>{{ ticket.participant_name || '—' }}</p>
			<p v-if="ticket.participant_email">{{ ticket.participant_email }}</p>
			<p v-if="ticket.participant_phone">{{ ticket.participant_phone }}</p>
			<p v-if="ticket.holder_customer_no">{{ t('eventManagement.holder', { id: ticket.holder_customer_no }) }}</p>
		</section>
		<section>
			<h3 class="font-semibold">{{ t('participants.buyer') }}</h3>
			<p>{{ ticket.buyer_name || '—' }}</p>
			<p v-if="ticket.buyer_email">{{ ticket.buyer_email }}</p>
			<p v-if="ticket.buyer_phone">{{ ticket.buyer_phone }}</p>
			<UButton v-if="canEdit && canResend" variant="outline" class="mt-2" :loading="sending" @click="resend">
				{{ t('participants.resend') }}
			</UButton>
			<p v-if="deliveryMessage" role="status">{{ t('participants.' + deliveryMessage) }}</p>
		</section>
		<p v-if="ticket.vehicle_plate">{{ t('participants.plate') }} · {{ ticket.vehicle_plate }}</p>
		<section v-if="full">
			<UButton v-if="!documents" :loading="loading" icon="i-lucide-files" variant="soft" @click="loadDocuments">{{ t('participants.documents') }}</UButton>
			<p v-if="failed" role="alert">{{ t('participants.loadFailed') }}</p>
			<template v-if="documents">
				<h3 class="font-semibold">{{ t('participants.documents') }}</h3>
				<p v-if="!Object.keys(documents).length">{{ t('participants.noDocuments') }}</p>
				<figure v-for="(image, key) in documents" :key="key" class="mt-3">
					<figcaption>{{ t('participants.' + key) }}</figcaption>
					<img class="w-full rounded-md" :src="'data:image/jpeg;base64,' + image" :alt="t('participants.' + key)" />
				</figure>
			</template>
		</section>
	</div>
</template>
