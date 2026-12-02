import { EventStatus, UserRoles } from 'yeppi-common';
import { useAuthStore } from '~/stores/Auth/Auth';
import { eventDetailsPayload, thumbnailFailureMessage, type EventTicketType, type MerchantEvent } from '~/utils/event-form';
import { useEventBusy, useEventDetailsForm } from '~/composables/useEventDetailsForm';

type TicketRow = {
	id: string; order_no: string; participant_name: string | null; status: string; refunded: boolean; record_type: 'order' | 'sale'; holder_customer_no: string | null;
};
type RefundQuote = { amount: number; cash_charge_max: number; currency_code: string };

export function useCanManageEventMoney() {
	const auth = useAuthStore();
	return computed(() => auth.user?.role === UserRoles.MERCHANT_ADMIN);
}

export function useEventEditor(id: string, activeTab = ref('details')) {
	const { t, busy, failure, run } = useEventBusy();
	const api = `/merchant/events/${id}`;
	const toast = useToast();
	const canManageMoney = useCanManageEventMoney();
	const requestFetch = useRequestFetch();
	const email = useEventUpdateEmail(id);
	const admission = useEventAdmissionHistory(id);
	const cancelling = ref(false);
	const policyFile = ref<File>();
	const refundOpen = ref(false);
	const refundTickets = ref<TicketRow[]>([]);
	const refundReference = ref('');
	const refundRequest = ref('');
	const refundQuote = ref<RefundQuote>();
	const cashChargeRefund = ref(0);
	const refundTotal = computed(() => Math.round(((refundQuote.value?.amount ?? 0) + Number(cashChargeRefund.value)) * 100) / 100);
	const orderFilter = computed(() => refundTickets.value[0]?.order_no);
	const editType = ref<string | null>(null);
	const typeOpen = ref(false);
	const ticketPage = ref(1);
	const ready = useAsyncData(`event-${id}`, () => requestFetch<MerchantEvent>(api));
	const { data, error: fetchError, refresh } = ready;
	const { data: ticketList, status: ticketStatus, error: ticketError, execute: loadTickets } = useAsyncData(
		`event-tickets-${id}`,
		() => $fetch<{ tickets: TicketRow[]; total: number }>(`${api}/tickets`, { query: { skip: (ticketPage.value - 1) * 25 } }),
		{ immediate: false, server: false },
	);
	watch([activeTab, ticketPage], () => {
		if (activeTab.value === 'participants') void loadTickets();
	});
	const details = useEventDetailsForm(data.value);
	if (!data.value) {
		const stop = watch(data, (event) => {
			if (!event) return;
			details.applyEvent(event);
			stop();
		}, { flush: 'sync' });
	}
	const type = reactive({ code: '', name: '', currency_code: 'MYR', price: 0, early_bird_price: null as number | null, is_active: true });
	const tabs = computed(() => [
		{ label: t('eventManagement.details'), value: 'details', icon: 'i-lucide-calendar-days' },
		{ label: t('eventManagement.ticketTypes'), value: 'types', icon: 'i-lucide-ticket' },
		{ label: t('eventManagement.participants'), value: 'participants', icon: 'i-lucide-users' },
	]);
	const cancelled = computed(() => data.value?.status === EventStatus.CANCELLED);
	const formatMoney = (value: number, currency: string) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value);

	async function save() {
		await run(async () => {
			let thumbnail_urls: string[];
			try {
				thumbnail_urls = await details.resolveThumbnailUrls();
			} catch (error) {
				failure.value = thumbnailFailureMessage(error, t('eventManagement.imageUploadFailed'));
				return;
			}
			const event = await $fetch<MerchantEvent>(api, {
				method: 'PATCH',
				body: eventDetailsPayload(details.form, thumbnail_urls, data.value),
			});
			details.applyThumbnails({ ...event, thumbnail_urls });
			toast.add({ title: t('eventManagement.saved'), color: 'primary' });
			await refresh();
		});
	}

	function openType(row?: EventTicketType) {
		editType.value = row?.id ?? null;
		Object.assign(type, { code: row?.code ?? '', name: row?.name ?? '', price: row?.price ?? 0,
			early_bird_price: row?.early_bird_price ?? null, currency_code: row?.currency_code ?? 'MYR',
			is_active: row?.is_active ?? true });
		failure.value = '';
		typeOpen.value = true;
	}

	async function saveType() {
		await run(async () => {
			const endpoint = `${api}/ticket-types${editType.value ? '/' + editType.value : ''}`;
			await $fetch(endpoint, { method: editType.value ? 'PATCH' : 'POST', body: type });
			typeOpen.value = false;
			await refresh();
			toast.add({ title: t('eventManagement.ticketTypeSaved'), color: 'primary' });
		});
	}

	async function setStatus(status: EventStatus) {
		await run(async () => {
			await $fetch(`${api}/status`, { method: 'PATCH', body: { status } });
			cancelling.value = false;
			await refresh();
			toast.add({ title: status === EventStatus.CANCELLED ? t('eventManagement.cancelled') : t('eventManagement.published'), color: 'primary' });
		});
	}

	function toggleRefund(ticket: TicketRow, checked: boolean | 'indeterminate') {
		if (checked === true) refundTickets.value.push(ticket);
		else refundTickets.value = refundTickets.value.filter((row) => row.id !== ticket.id);
	}

	async function openRefund() {
		if (!orderFilter.value) return;
		refundRequest.value = crypto.randomUUID();
		refundReference.value = '';
		cashChargeRefund.value = 0;
		refundQuote.value = undefined;
		refundOpen.value = true;
		await run(async () => {
			refundQuote.value = await $fetch<RefundQuote>(`${api}/tickets/refund/preview`, {
				method: 'POST', body: { ticket_ids: refundTickets.value.map((row) => row.id), order_no: orderFilter.value },
			});
		});
	}

	async function recordRefund() {
		if (!orderFilter.value || !refundReference.value.trim() || !refundQuote.value) return;
		await run(async () => {
			const result = await $fetch<{ amount: number }>(`${api}/tickets/refund`, {
				method: 'POST',
				body: {
					ticket_ids: refundTickets.value.map((row) => row.id), order_no: orderFilter.value,
					reference: refundReference.value, request_id: refundRequest.value, expected_amount: refundTotal.value, cash_charge_refund: Number(cashChargeRefund.value),
				},
			});
			refundOpen.value = false;
			refundTickets.value = [];
			await loadTickets();
			toast.add({ title: t('eventManagement.refundRecorded'), description: String(result.amount), color: 'primary' });
		});
	}

	async function uploadPolicy() {
		const file = policyFile.value;
		if (!file) return;
		await run(async () => {
			if (file.size > 5 * 1024 * 1024) {
				failure.value = t('eventManagement.policyTooLarge');
				return;
			}
			const pdfBase64 = await new Promise<string>((resolve, reject) => {
				const reader = new FileReader();
				reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
				reader.onerror = reject;
				reader.readAsDataURL(file);
			});
			await $fetch(`${api}/policy`, { method: 'POST', body: { pdf_base64: pdfBase64 } });
			policyFile.value = undefined;
			await refresh();
			toast.add({ title: t('eventManagement.policyUploaded'), color: 'primary' });
		});
	}

	return {
		ready, canManageMoney, activeTab, busy, failure, cancelling, policyFile, email, admission,
		refundOpen, refundTickets, refundReference, refundQuote, cashChargeRefund, refundTotal, orderFilter,
		editType, typeOpen, ticketPage, data, fetchError, refresh, ticketList, ticketStatus, ticketError, loadTickets,
		form: details.form, type, policies: details.policies, tabs, cancelled, formatMoney, save, openType, saveType, setStatus, toggleRefund,
		openRefund, recordRefund, uploadPolicy, thumbnailUrls: details.thumbnailUrls, thumbnailDropzoneKey: details.thumbnailDropzoneKey,
		setPendingThumbnails: details.setPendingThumbnails, removeThumbnail: details.removeThumbnail,
	};
}
