import {
	eventCreatePayload,
	eventTicketTypeBody,
	thumbnailFailureMessage,
	type EventTicketTypeDraft,
	type EventTicketTypeInput,
} from '~/utils/event-form';
import { useEventBusy, useEventDetailsForm } from '~/composables/useEventDetailsForm';
import { useEventAddons } from '~/composables/useEventAddons';

export function useEventCreate() {
	const toast = useToast();
	const { t, busy, failure, run } = useEventBusy();
	const details = useEventDetailsForm();
	const addons = useEventAddons();
	const ticketTypes = ref<EventTicketTypeDraft[]>([]);

	function saveTicketTypeDraft(payload: { key: string | null; input: EventTicketTypeInput }) {
		const input = eventTicketTypeBody(payload.input);
		if (payload.key) {
			ticketTypes.value = ticketTypes.value.map(row => row.key === payload.key ? { key: row.key, ...input } : row);
			return;
		}
		ticketTypes.value = [...ticketTypes.value, { key: crypto.randomUUID(), ...input }];
	}

	function removeTicketTypeDraft(key: string) {
		for (const row of addons.addonRows.value) {
			row.ticket_type_ids = row.ticket_type_ids?.filter(id => id !== key);
		}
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
			const event = await $fetch<{ id: string }>('/merchant/events', {
				method: 'POST',
				body: eventCreatePayload(
					details.form,
					thumbnail_urls,
					ticketTypes.value,
					addons.isFullPackage.value ? addons.addonsPayload() : undefined,
				),
			});
			details.applyThumbnails({ thumbnail_urls });
			toast.add({ title: t('eventManagement.saved'), color: 'primary' });
			await navigateTo(`/events/${event.id}`);
		});
	}

	return {
		busy, failure, save, ticketTypes, saveTicketTypeDraft, removeTicketTypeDraft, ...details, ...addons,
	};
}
