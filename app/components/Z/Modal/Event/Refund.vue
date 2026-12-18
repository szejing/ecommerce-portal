<script setup lang="ts">
type RefundQuote = { amount: number; cash_charge_max: number; currency_code: string };

const props = defineProps<{
	eventId: string;
	orderNo: string;
	count: number;
	ticketIds: string[];
}>();

const emit = defineEmits<{
	close: [recorded: boolean];
}>();

const { t } = useI18n();
const toast = useToast();
const ticketIds = [...props.ticketIds];
const requestId = crypto.randomUUID();
const reference = ref('');
const quote = ref<RefundQuote>();
const cashChargeRefund = ref(0);
const failure = ref('');
const busy = ref(false);
const submitting = ref(false);
let settled = false;

const refundTotal = computed(() => Math.round(((quote.value?.amount ?? 0) + Number(cashChargeRefund.value)) * 100) / 100);

function formatMoney(value: number, currency: string) {
	try {
		return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value);
	} catch {
		return `${currency} ${value}`;
	}
}

function failureMessage(error: unknown) {
	const response = error as { data?: { message?: string } };
	return response.data?.message || (error instanceof RangeError ? t('eventManagement.timeZoneError') : t('eventManagement.saveFailed'));
}

function settle(recorded = false) {
	if (settled) return;
	settled = true;
	emit('close', recorded);
}

function onOpenChange(value: boolean) {
	if (!value) settle();
}

async function loadQuote() {
	busy.value = true;
	failure.value = '';
	try {
		const next = await $fetch<RefundQuote>(`/merchant/events/${props.eventId}/tickets/refund/preview`, {
			method: 'POST',
			body: { ticket_ids: ticketIds, order_no: props.orderNo },
		});
		if (!settled) quote.value = next;
	} catch (error) {
		if (!settled) failure.value = failureMessage(error);
	} finally {
		if (!settled) busy.value = false;
	}
}

async function recordRefund() {
	if (submitting.value || settled || !reference.value.trim() || !quote.value) return;
	submitting.value = true;
	failure.value = '';
	try {
		const result = await $fetch<{ amount: number }>(`/merchant/events/${props.eventId}/tickets/refund`, {
			method: 'POST',
			body: {
				ticket_ids: ticketIds,
				order_no: props.orderNo,
				reference: reference.value,
				request_id: requestId,
				expected_amount: refundTotal.value,
				cash_charge_refund: Number(cashChargeRefund.value),
			},
		});
		toast.add({ title: t('eventManagement.refundRecorded'), description: String(result.amount), color: 'primary' });
		settle(true);
	} catch (error) {
		failure.value = failureMessage(error);
	} finally {
		submitting.value = false;
	}
}

onMounted(() => {
	void loadQuote();
});
</script>

<template>
	<UModal
		:title="t('eventManagement.refundTitle')"
		:description="t('eventManagement.refundDescription')"
		:dismissible="!submitting"
		:close="{ onClick: () => settle() }"
		@update:open="onOpenChange"
	>
		<template #body>
			<UForm :state="{ reference }" class="space-y-4" @submit="recordRefund">
				<UAlert v-if="failure" color="error" :title="failure" role="alert" />
				<p class="text-sm">{{ t('eventManagement.selected', { count, id: orderNo }) }}</p>
				<UFormField :label="t('eventManagement.refundReference')" name="reference" required>
					<UInput v-model="reference" required maxlength="120" class="w-full" :disabled="submitting" />
				</UFormField>
				<template v-if="quote">
					<UFormField v-if="quote.cash_charge_max" :label="t('eventManagement.cashChargeRefund')" :help="t('eventManagement.cashChargeHelp')">
						<UInput v-model.number="cashChargeRefund" type="number" min="0" :max="quote.cash_charge_max" step="0.01" class="w-full" :disabled="submitting" />
					</UFormField>
					<p class="font-semibold tabular-nums">{{ t('eventManagement.refundTotal', { amount: formatMoney(refundTotal, quote.currency_code) }) }}</p>
				</template>
				<UButton type="submit" color="error" :disabled="!quote || busy" :loading="submitting || busy">{{ t('eventManagement.recordRefund') }}</UButton>
			</UForm>
		</template>
	</UModal>
</template>
