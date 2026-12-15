<template>
	<UCard>
		<template #header>
			<div class="flex items-center justify-between gap-2">
				<h3 class="flex items-center gap-2 font-semibold">
					<UIcon name="i-heroicons-ticket" class="size-5" />
					Event Tickets
				</h3>
				<UButton icon="i-heroicons-arrow-path" aria-label="Refresh ticket delivery" color="neutral" variant="ghost" :disabled="!!action" @click="emit('refresh')" />
			</div>
		</template>
		<div class="space-y-3 text-sm">
			<div class="space-y-2 rounded-lg border border-default bg-muted p-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<UBadge :color="status.color" variant="soft">{{ status.label }}</UBadge>
					<span>Attempts {{ delivery.attempt_count }}</span>
				</div>
				<p v-if="delivery.last_attempt_at">Last attempt {{ formatTime(delivery.last_attempt_at) }}</p>
				<p v-if="delivery.failure_reason" class="text-error">{{ delivery.failure_reason }}</p>
				<p v-if="delivery.next_retry_at">Next retry {{ formatTime(delivery.next_retry_at) }}</p>
			</div>
			<UButton block icon="i-heroicons-arrow-down-tray" color="neutral" variant="outline" :disabled="!delivery.can_download || !!action" :loading="action === 'download'" @click="emit('download')">
				Download tickets
			</UButton>
			<UButton block icon="i-heroicons-paper-airplane" variant="soft" :disabled="!canSend" :loading="action === 'resend'" @click="openDialog">
				Resend tickets
			</UButton>
		</div>
		<UModal v-model:open="open" title="Resend tickets" description="The PDF includes valid admission codes. Changing the recipient applies only to this email.">
			<template #body>
				<form class="space-y-4" @submit.prevent="send">
					<UFormField label="Recipient email" required>
						<UInput v-model="email" class="w-full" type="email" required @update:model-value="confirmed = false" />
					</UFormField>
					<UCheckbox v-if="override" v-model="confirmed" required :label="`I confirm sending the tickets to ${email.trim()}.`" class="break-all" />
					<div class="flex justify-end gap-2">
						<UButton color="neutral" variant="outline" @click="open = false">Cancel</UButton>
						<UButton type="submit" :disabled="!canSend || !email.trim() || (override && !confirmed)">Send tickets</UButton>
					</div>
				</form>
			</template>
		</UModal>
	</UCard>
</template>

<script setup lang="ts">
import type { TicketDeliveryResp } from '~/repository/modules/order/models/response/ticket-delivery.resp';

const props = defineProps<{ delivery: TicketDeliveryResp; action?: 'resend' | 'download' }>();
const emit = defineEmits<{ resend: [requestId: string, email?: string]; download: []; refresh: [] }>();
const statuses = {
	unavailable: { label: 'Unavailable', color: 'neutral' },
	ready: { label: 'No delivery record', color: 'neutral' },
	pending: { label: 'Pending', color: 'info' },
	sending: { label: 'Sending', color: 'info' },
	sent: { label: 'Sent', color: 'success' },
	failed: { label: 'Failed', color: 'error' },
	uncertain: { label: 'Delivery unconfirmed', color: 'warning' },
} as const;
const status = computed(() => statuses[props.delivery.status]);
const formatTime = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const canSend = computed(() => !props.action && props.delivery.can_resend && !props.delivery.next_retry_at && !['pending', 'sending'].includes(props.delivery.status));
const open = ref(false);
const email = ref('');
const confirmed = ref(false);
const override = computed(() => email.value.trim() !== props.delivery.email);
let requestId = '';

function openDialog() {
	email.value = props.delivery.email ?? '';
	confirmed.value = false;
	requestId = crypto.randomUUID();
	open.value = true;
}

function send() {
	if (!open.value || !canSend.value || !email.value.trim() || (override.value && !confirmed.value)) return;
	open.value = false;
	emit('resend', requestId, override.value ? email.value.trim() : undefined);
}
</script>
