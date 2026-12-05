<template>
	<UModal
		:title="t('components.orderDetail.generatePaymentQr')"
		:ui="{ content: 'w-full sm:max-w-md' }"
		@update:open="
			(value) => {
				if (!value) close();
			}
		"
	>
		<template #body>
			<div class="space-y-4" :aria-busy="loading">
				<p class="text-sm text-muted">{{ t('staffAppointment.immediate') }}</p>
				<p v-if="loading" role="status">{{ t('components.orderDetail.paymentQrLoading') }}</p>
				<div v-else-if="error" class="space-y-2">
					<p role="alert" class="text-sm text-error">{{ error }}</p>
					<UButton v-if="canRetry" :label="t('common.retry')" @click="load" />
				</div>
				<p v-else-if="paid" role="status" class="text-center font-semibold text-primary">{{ t('components.orderDetail.paymentQrConfirmed') }}</p>
				<template v-else-if="url">
					<p class="text-center font-semibold tabular-nums">{{ formatCurrency(requestAmount, currencyCode) }}</p>
					<img v-if="qr" :src="qr" :alt="t('components.orderDetail.generatePaymentQr')" class="mx-auto size-56 rounded-lg bg-white p-2" />
					<UButton block variant="soft" class="min-h-11" :label="t('components.orderDetail.copyPaymentLink')" @click="copy" />
					<UButton
						block
						color="neutral"
						variant="outline"
						class="min-h-11"
						:to="url"
						target="_blank"
						external
						:label="t('components.orderDetail.openPaymentLink')"
					/>
				</template>
			</div>
		</template>
		<template #footer><UButton color="neutral" variant="soft" :label="t('common.close')" @click="close" /></template>
	</UModal>
</template>

<script setup lang="ts">
import QRCode from 'qrcode';
import { formatCurrency } from 'yeppi-common';
import type {
	StaffAppointmentPaymentLinkResp,
	StaffAppointmentPaymentStatusResp,
	StaffAppointmentResult,
} from '~/repository/modules/appointment/models/response/staff-appointment.resp';
import { counterSaleErrorMessage } from '~/utils/counter-sale';
import { failedNotification, successNotification } from '~/stores/AppUi/AppUi';
import { PAYMENT_QR_POLL_MS, PAYMENT_QR_MAX_WAIT_MS, PAYMENT_QR_PAID_CLOSE_DELAY_MS } from '~/utils/payment-qr-wait';

const props = defineProps<{ appointment: StaffAppointmentResult; amount: number; paymentMethod: string; currencyCode: string }>();
const emit = defineEmits<{
	close: [];
	refresh: [status: StaffAppointmentPaymentStatusResp];
	link: [link: StaffAppointmentPaymentLinkResp];
}>();
const { t } = useI18n();
const { $api } = useNuxtApp();
const loading = ref(true);
const error = ref('');
const canRetry = ref(true);
const paid = ref(false);
const url = ref('');
const qr = ref('');
const requestAmount = ref(props.amount);
let requestId = props.appointment.payment_request_id || '';
let regenerate = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let timeout: ReturnType<typeof setTimeout> | undefined;
let closed = false;
function stop() {
	clearTimeout(timer);
	clearTimeout(timeout);
}
function close() {
	if (closed) return;
	closed = true;
	stop();
	emit('close');
}
async function isRequestPending() {
	const status = await $api.appointment.paymentStatus(props.appointment.appointment_code, requestId);
	if (closed) return false;
	const requestStatus = status.status.toLowerCase();
	requestAmount.value = Number(status.amount);
	emit('refresh', { ...status, status: requestStatus });
	if (requestStatus === 'pending') return true;

	stop();
	if (requestStatus === 'paid') {
		paid.value = true;
		timer = setTimeout(() => {
			successNotification(t('components.orderDetail.paymentQrConfirmed'));
			close();
		}, PAYMENT_QR_PAID_CLOSE_DELAY_MS);
	} else {
		regenerate = requestStatus === 'expired' || requestStatus === 'replaced';
		canRetry.value = regenerate;
		error.value = t(regenerate ? 'staffAppointment.linkExpired' : 'staffAppointment.linkUnavailable');
	}
	return false;
}
async function poll() {
	if (closed) return;
	try {
		if (!(await isRequestPending())) return;
	} catch {
		/* Retry while the payment window remains open. */
	}
	if (!closed) timer = setTimeout(poll, PAYMENT_QR_POLL_MS);
}
async function load() {
	loading.value = true;
	error.value = '';
	stop();
	try {
		if (requestId && !regenerate && !(await isRequestPending())) return;
		let checkout = props.appointment.checkout_url || props.appointment.payment_url;
		if (regenerate || !checkout || !requestId) {
			const response = await $api.appointment.paymentLink(props.appointment.appointment_code, { amount: props.amount, payment_method: props.paymentMethod });
			if (closed) return;
			requestId = response.payment_request_id;
			requestAmount.value = Number(response.amount);
			regenerate = false;
			checkout = response.checkout_url || response.payment_url;
			emit('link', response);
		}
		if (!checkout) throw new Error(t('components.orderDetail.paymentQrUnavailable'));
		if (closed) return;
		url.value = checkout;
		qr.value = await QRCode.toDataURL(checkout, { margin: 1, width: 224 });
		if (closed) return;
		timer = setTimeout(poll, PAYMENT_QR_POLL_MS);
		timeout = setTimeout(() => {
			failedNotification(t('components.orderDetail.paymentQrWaitTimeout'));
			close();
		}, PAYMENT_QR_MAX_WAIT_MS);
	} catch (failure) {
		if (!closed) error.value = counterSaleErrorMessage(failure, failure instanceof Error ? failure.message : t('components.orderDetail.paymentQrFailed'));
	} finally {
		loading.value = false;
	}
}
async function copy() {
	try {
		await navigator.clipboard.writeText(url.value);
		successNotification(t('components.orderDetail.copyPaymentLinkSuccess'));
	} catch {
		failedNotification(t('components.orderDetail.copyPaymentLinkFailed'));
	}
}
onMounted(load);
onUnmounted(() => {
	closed = true;
	stop();
});
</script>
