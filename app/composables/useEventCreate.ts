import { eventDetailsPayload, thumbnailFailureMessage, type MerchantEvent } from '~/utils/event-form';
import { useEventBusy, useEventDetailsForm } from '~/composables/useEventDetailsForm';

export function useEventCreate() {
	const toast = useToast();
	const { t, busy, failure, run } = useEventBusy();
	const details = useEventDetailsForm();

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
			details.applyThumbnails({ ...event, thumbnail_urls });
			toast.add({ title: t('eventManagement.saved'), color: 'primary' });
			await navigateTo(`/events/${event.id}`);
		});
	}

	return { busy, failure, save, ...details };
}
