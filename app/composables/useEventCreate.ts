import {
	eventDetailsPayload,
	eventTicketTypeBody,
	thumbnailFailureMessage,
	type EventTicketTypeDraft,
	type EventTicketTypeInput,
	type MerchantEvent,
} from '~/utils/event-form';
import { useEventBusy, useEventDetailsForm } from '~/composables/useEventDetailsForm';

export function useEventCreate() {
	const toast = useToast();
	const { t, busy, failure, run } = useEventBusy();
	const details = useEventDetailsForm();
	const ticketTypes = ref<EventTicketTypeDraft[]>([]);
	const ticketEditorOpen = ref(false);

	function saveTicketTypeDraft(payload: { key: string | null; input: EventTicketTypeInput }) {
		const input = eventTicketTypeBody(payload.input);
		if (payload.key) {
			ticketTypes.value = ticketTypes.value.map(row => row.key === payload.key ? { key: row.key, ...input } : row);
			return;
		}
		ticketTypes.value = [...ticketTypes.value, { key: crypto.randomUUID(), ...input }];
	}

	function removeTicketTypeDraft(key: string) {
		ticketTypes.value = ticketTypes.value.filter(row => row.key !== key);
	}

	async function save() {
		await run(async () => {
			let thumbnail_urls: string[];
			try {
				thumbnail_urls = await details.resolveThumbnailUrls();
			} catch (error) {
				failure.value = thumbnailFailureMessage(error, t('eventManagement.imageUploadFailed'));
				return;
			}
			const event = await $fetch<MerchantEvent>('/merchant/events', {
				method: 'POST',
				body: eventDetailsPayload(details.form, thumbnail_urls),
			});
			const missed: string[] = [];
			for (const draft of ticketTypes.value) {
				try {
					await $fetch(`/merchant/events/${event.id}/ticket-types`, {
						method: 'POST',
						body: eventTicketTypeBody(draft),
					});
				} catch {
					missed.push(draft.name);
				}
			}
			details.applyThumbnails({ ...event, thumbnail_urls });
			toast.add({ title: t('eventManagement.saved'), color: 'primary' });
			if (missed.length) {
				toast.add({ title: t('eventManagement.ticketTypesPartial', { names: missed.join(', ') }), color: 'error' });
			}
			await navigateTo(`/events/${event.id}`);
		});
	}

	return {
		busy, failure, save, ticketTypes, ticketEditorOpen, saveTicketTypeDraft, removeTicketTypeDraft, ...details,
	};
}
