import { ParticipantInformationPolicy } from 'yeppi-common';
import { dir } from '~/utils/constants/dir';
import { appendEventThumbnails, eventThumbnailUrls, uniqueImageFile, withoutEventThumbnail } from '~/utils/event-thumbnails';
import { defaultEventSalesStart, initialEventDetailsForm, type EventDetailsSource, type MerchantEvent } from '~/utils/event-form';

export function useEventBusy() {
	const { t } = useI18n();
	const busy = ref(false);
	const failure = ref('');

	async function run(work: () => Promise<void>) {
		if (busy.value) return;
		busy.value = true;
		failure.value = '';
		try {
			await work();
		} catch (error) {
			const response = error as { data?: { message?: string } };
			failure.value = response.data?.message || (error instanceof RangeError ? t('eventManagement.timeZoneError') : t('eventManagement.saveFailed'));
		} finally {
			busy.value = false;
		}
	}

	return { t, busy, failure, run };
}

export function useEventDetailsForm(event?: EventDetailsSource | null) {
	const { t } = useI18n();
	const form = reactive(initialEventDetailsForm(event));
	if (!event) {
		watch(() => form.timezone, (zone, previousZone) => {
			if (form.sales_start === defaultEventSalesStart(previousZone)) form.sales_start = defaultEventSalesStart(zone);
		});
	}
	const thumbnailUrls = ref<string[]>(eventThumbnailUrls(event));
	const pendingThumbnails = ref<File[]>([]);
	const thumbnailDropzoneKey = ref(0);
	const settingsStore = useSettingStore();
	const policies = computed(() => {
		const merchantPolicy = settingsStore.getSetting('Events', 'ParticipantInformationPolicy')?.getString();
		const defaultPolicy = merchantPolicy === ParticipantInformationPolicy.ALL_PARTICIPANTS
			? ParticipantInformationPolicy.ALL_PARTICIPANTS
			: ParticipantInformationPolicy.BUYER_ONLY;

		return [
			{ label: t('eventManagement.buyerOnly'), help: t('eventManagement.buyerOnlyHelp'), value: ParticipantInformationPolicy.BUYER_ONLY },
			{ label: t('eventManagement.allParticipants'), help: t('eventManagement.allParticipantsHelp'), value: ParticipantInformationPolicy.ALL_PARTICIPANTS },
		].map(option => ({
			...option,
			// Show the effective choice while retaining inheritance until staff change it.
			value: form.participant_policy === 'inherit' && option.value === defaultPolicy ? 'inherit' as const : option.value,
		}));
	});

	function applyThumbnails(next?: EventDetailsSource | null) {
		thumbnailUrls.value = eventThumbnailUrls(next);
		pendingThumbnails.value = [];
		thumbnailDropzoneKey.value += 1;
	}

	function applyEvent(next?: MerchantEvent | null) {
		Object.assign(form, initialEventDetailsForm(next));
		applyThumbnails(next);
	}

	function setPendingThumbnails(files: File[]) {
		pendingThumbnails.value = files;
	}

	function removeThumbnail(removed: unknown) {
		thumbnailUrls.value = withoutEventThumbnail(thumbnailUrls.value, removed);
	}

	async function resolveThumbnailUrls() {
		const uploaded: string[] = [];
		for (const file of pendingThumbnails.value) {
			const { image } = await useNuxtApp().$api.image.upload(uniqueImageFile(file), `${dir.events}/thumbnails`);
			if (!image?.url) throw new Error(t('eventManagement.imageUploadFailed'));
			uploaded.push(image.url);
		}
		return appendEventThumbnails(thumbnailUrls.value, uploaded);
	}

	return {
		form, policies, thumbnailUrls, thumbnailDropzoneKey, setPendingThumbnails, removeThumbnail,
		resolveThumbnailUrls, applyThumbnails, applyEvent,
	};
}
