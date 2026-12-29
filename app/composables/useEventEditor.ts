import { EventStatus } from 'yeppi-common';
import type { Participant as TicketRow, ParticipantFilters, ParticipantsPage } from '~/utils/types/event-management';
import {
	eventDetailsPayload,
	thumbnailFailureMessage,
	type EventTicketTypeInput,
	type MerchantEvent,
} from '~/utils/event-form';
import { useEventBusy, useEventDetailsForm } from '~/composables/useEventDetailsForm';
import { useEventAddons } from '~/composables/useEventAddons';

export function useEventEditor(id: string, activeTab = ref('details')) {
	const { t, busy, failure, run } = useEventBusy();
	const api = `/merchant/events/${id}`;
	const toast = useToast();
	const canManageSponsors = useCanManageSponsors();
	const { full: canManageMoney, canEdit } = useEventPermissions();
	const auth = useAuthStore();
	const canViewAffiliates = computed(() => auth.canUseStaffPermission('events.view') && auth.canUseStaffPermission('marketing.affiliates.view'));
	const canEditAffiliates = computed(() => canViewAffiliates.value && canEdit.value && auth.canUseStaffPermission('marketing.affiliates.edit'));
	const requestFetch = useRequestFetch();
	const email = useEventUpdateEmail(id);
	const filters = ref<ParticipantFilters>({ search: '', ticket_type_id: 'all', payment: 'all', attendance: 'all', sort: 'newest' });
	const query = computed(() => Object.fromEntries(Object.entries(filters.value)
		.filter(([key, value]) => key === 'search' ? value.trim() : value !== 'all')));
	const cancelling = ref(false);
	const policyFile = ref<File>();
	const refundTickets = ref<TicketRow[]>([]);
	const orderFilter = computed(() => refundTickets.value[0]?.order_no);
	const ticketPage = ref(1);
	const ready = useAsyncData(`event-${id}`, () => requestFetch<MerchantEvent>(api));
	const { data, error: fetchError, refresh } = ready;
	const { data: ticketList, status: ticketStatus, error: ticketError, execute: loadTickets } = useAsyncData(
		`event-participants-${id}`,
		(_, { signal }) => $fetch<ParticipantsPage>(`${api}/tickets/participants`, {
			query: { ...query.value, skip: (ticketPage.value - 1) * 20 }, signal,
		}),
		{ immediate: false, server: false },
	);
	watch(query, () => {
		ticketPage.value = 1;
		refundTickets.value = [];
	});
	watch([activeTab, ticketPage, query], () => {
		if (activeTab.value === 'participants') void loadTickets();
	});
	const details = useEventDetailsForm(data.value);
	const addons = useEventAddons(data.value);
	if (!data.value) {
		const stop = watch(data, (event) => {
			if (!event) return;
			details.applyEvent(event);
			addons.applyAddons(event);
			stop();
		}, { flush: 'sync' });
	}
	const tabs = computed(() => [
		{ label: t('eventManagement.details'), value: 'details', icon: 'i-lucide-calendar-days' },
		...(canManageSponsors.value ? [{ label: t('sponsor.title'), value: 'sponsors', icon: 'i-lucide-handshake' }] : []),
		{ label: t('eventManagement.participants'), value: 'participants', icon: 'i-lucide-users' },
		...(canViewAffiliates.value ? [{ label: t('eventManagement.affiliates.title'), value: 'affiliates', icon: 'i-lucide-link' }] : []),
	]);
	const cancelled = computed(() => data.value?.status === EventStatus.CANCELLED);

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

	async function saveType(input: EventTicketTypeInput, id: string | null) {
		await run(async () => {
			const endpoint = `${api}/ticket-types${id ? '/' + id : ''}`;
			await $fetch(endpoint, { method: id ? 'PATCH' : 'POST', body: input });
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

	async function saveAddons() {
		await run(async () => {
			const saved = await $fetch<MerchantEvent>(`${api}/addons`, {
				method: 'PUT',
				body: addons.addonsPayload(),
			});
			addons.applyAddons(saved);
			await refresh();
			toast.add({ title: t('eventManagement.addons.saved'), color: 'primary' });
		});
	}

	return {
		ready, canManageMoney, activeTab, busy, failure, cancelling, policyFile, email, filters, query, canEdit, canViewAffiliates, canEditAffiliates,
		refundTickets, orderFilter,
		ticketPage, data, fetchError, refresh, ticketList, ticketStatus, ticketError, loadTickets,
		form: details.form, policies: details.policies, tabs, cancelled, save, saveType, setStatus, toggleRefund,
		uploadPolicy, thumbnailUrls: details.thumbnailUrls, thumbnailDropzoneKey: details.thumbnailDropzoneKey,
		setPendingThumbnails: details.setPendingThumbnails,
		...addons, saveAddons,
	};
}
