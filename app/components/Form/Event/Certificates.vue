<script setup lang="ts">
import { createReusableTemplate } from '@vueuse/core';

const props = defineProps<{
	eventId: string;
	filters: Record<string, string>;
	selected: string[];
	disabled: boolean;
}>();
const emit = defineEmits<{ enabled: [boolean]; clear: [] }>();
const { t } = useI18n();
const api = computed(() => `/merchant/events/${encodeURIComponent(props.eventId)}/tickets/certificates`);
type Settings = { enabled: boolean; prefix: string; start_number: number; has_image: boolean; locked: boolean };
type Scope = { filters: Record<string, string> } | { ticket_ids: string[] };
type Action = 'download' | 'send';
type Counts = { total: number; ready: number; ineligible: number; missing_name: number; missing_email: number; sent: number; sending: number; confirmation: string; limit: number };
type Review = { scope: Scope; action: Action; details: Counts };
type Delivery = { id: string; state: 'running' | 'complete' | 'interrupted'; total: number; sent: number; failed: number; skipped: number; uncertain: number; pending: number; in_flight: number };
const counts = ['total', 'ready', 'ineligible', 'missing_name', 'missing_email', 'sent', 'sending'] as const;
const saved = ref<Settings>();
const draft = reactive({ enabled: false, prefix: '', start_number: '1' });
const file = ref<File>();
const fileKey = ref(0);
const busy = ref(false);
const message = ref('');
const failure = ref('');
const review = ref<Review>();
const [DefineReviewBody, ReviewBody] = createReusableTemplate<{ current: Review }>();
const settingsFormId = useId();
const printTitle = ref<HTMLElement>();
const printTitleId = useId();
let reviewTrigger: HTMLElement | undefined;
const delivery = ref<Delivery>();
const statusKnown = ref(false);
const statusFailed = ref(false);
const sendBlocked = computed(() => !statusKnown.value || delivery.value?.state === 'running');
const overLimit = computed(() => !!review.value && review.value.details.ready > review.value.details.limit);
const dirty = computed(() => !!saved.value && (draft.enabled !== saved.value.enabled
	|| draft.prefix !== saved.value.prefix || draft.start_number !== String(saved.value.start_number) || !!file.value));
const issuanceBlocked = computed(() => busy.value || props.disabled || dirty.value || !saved.value?.enabled);
const filtered = computed(() => Object.keys(props.filters).some(key => key !== 'sort'));
const reviewScope = computed(() => t(review.value && 'ticket_ids' in review.value.scope
	? 'eventCertificates.onlySelected'
	: filtered.value ? 'eventCertificates.filtered' : 'eventCertificates.wholeEvent'));
function clearReview() {
	review.value = undefined;
}
async function cancelReview() {
	const trigger = reviewTrigger;
	const isPrint = review.value?.action === 'download';
	clearReview();
	if (isPrint) {
		await nextTick();
		trigger?.focus();
	}
}
function restoreSendFocus(event: Event) {
	event.preventDefault();
	if (!disposed && !review.value) reviewTrigger?.focus();
}
watch(printTitle, title => title?.focus(), { flush: 'post' });
let reviewVersion = 0;
watch([draft, file, () => props.filters, () => props.selected, () => props.disabled, () => props.eventId], () => {
	reviewVersion++;
	clearReview();
}, { deep: true, flush: 'sync' });

function resetDraft(settings: Settings) {
	Object.assign(draft, { enabled: settings.enabled, prefix: settings.prefix, start_number: String(settings.start_number) });
	file.value = undefined;
	fileKey.value++;
}

function apply(settings: Settings) {
	saved.value = settings;
	resetDraft(settings);
	emit('enabled', settings.enabled);
}

function discard() {
	if (busy.value || !saved.value || !dirty.value) return;
	resetDraft(saved.value);
	failure.value = '';
	message.value = '';
}

async function run(action: () => Promise<void>, defaultError = 'failed') {
	if (busy.value) return;
	busy.value = true;
	failure.value = '';
	message.value = '';
	try {
		await action();
	} catch (error) {
		const response = error as { status?: number; statusCode?: number };
		failure.value = (response.statusCode ?? response.status) === 409 ? 'conflict' : defaultError;
	} finally {
		busy.value = false;
	}
}

const load = async () => apply(await $fetch<Settings>(api.value));
let poll: ReturnType<typeof setTimeout> | undefined;
let disposed = false;
let checking = false;
function scheduleStatus() {
	clearTimeout(poll);
	if (!disposed && delivery.value?.state === 'running') {
		poll = setTimeout(() => refreshStatus(delivery.value?.id), 2000);
	}
}

async function refreshStatus(id?: string) {
	if (disposed || checking) return;
	checking = true;
	try {
		const { batch } = await $fetch<{ batch: Delivery | null }>(`${api.value}/send`, { query: id ? { batch_id: id } : undefined, retry: 0 });
		if (disposed) return;
		delivery.value = batch ?? undefined;
		statusKnown.value = true;
		statusFailed.value = false;
	} catch {
		statusKnown.value = false;
		statusFailed.value = true;
	} finally {
		checking = false;
		scheduleStatus();
	}
}

onMounted(() => {
	void run(load);
	void refreshStatus();
});
onBeforeUnmount(() => {
	disposed = true;
	clearTimeout(poll);
});

function selectFile(event: Event) {
	if (busy.value) return;
	const input = event.target as HTMLInputElement;
	file.value = input.files?.[0];
	if (file.value && file.value.size > 5 * 1024 * 1024) {
		failure.value = 'imageInvalid';
		file.value = undefined;
		fileKey.value++;
	} else {
		failure.value = '';
	}
}

function save() {
	if (busy.value || !saved.value) return;
	if (!/^[a-zA-Z0-9_-]{0,24}$/.test(draft.prefix) || !/^[1-9]\d{0,8}$/.test(draft.start_number)) {
		failure.value = 'numberInvalid';
		return;
	}
	if (draft.enabled && !saved.value?.has_image && !file.value) {
		failure.value = 'imageInvalid';
		return;
	}
	clearReview();
	const pendingFile = file.value;
	const body = { enabled: draft.enabled, prefix: draft.prefix, start_number: Number(draft.start_number) };
	void run(async () => {
		const image_base64 = pendingFile && await new Promise<string>((resolve, reject) => {
			const reader = new FileReader();
			reader.onerror = reject;
			reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
			reader.readAsDataURL(pendingFile);
		});
		apply(await $fetch<Settings>(api.value, { method: 'PUT', body: { ...body, image_base64 } }));
		message.value = 'saved';
	}, file.value ? 'imageInvalid' : 'failed');
}

function download(blob: Blob, filename: string) {
	if (!blob.size || blob.type !== 'application/pdf') throw new Error('PDF unavailable');
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sample() {
	return run(async () => download(await $fetch<Blob>(`${api.value}/sample`, { responseType: 'blob' }), 'certificate-sample.pdf'));
}

function inspect(action: Action, selection: 'all' | 'selected', event: MouseEvent) {
	if (issuanceBlocked.value || (action === 'send' && sendBlocked.value) || (selection === 'selected' && !props.selected.length)) return;
	const trigger = event.currentTarget as HTMLElement;
	clearReview();
	const scope: Scope = selection === 'all' ? { filters: { ...props.filters } } : { ticket_ids: [...props.selected] };
	const initialVersion = reviewVersion;
	return run(async () => {
		const details = await $fetch<Counts>(`${api.value}/preflight`, { method: 'POST', body: { action, scope } });
		if (!disposed && initialVersion === reviewVersion && !dirty.value) {
			reviewTrigger = trigger;
			review.value = { scope, action, details };
		}
	});
}

function confirm() {
	const current = review.value;
	if (!current?.details.ready || issuanceBlocked.value || overLimit.value || (current.action === 'send' && sendBlocked.value)) return;
	return run(async () => {
		clearReview();
		const { action, scope, details: { confirmation } } = current;
		const body = { scope, confirmation };
		if (action === 'download') {
			download(await $fetch<Blob>(`${api.value}/download`, { method: 'POST', body, responseType: 'blob', retry: 0 }), 'attendance-certificates.pdf');
		} else {
			const batch_id = crypto.randomUUID();
			try {
				delivery.value = await $fetch<Delivery>(`${api.value}/send`, { method: 'POST', body: { ...body, batch_id }, retry: 0 });
				scheduleStatus();
			} catch (error) {
				// The POST may have committed despite a lost reply, or another tab may have started a batch.
				await refreshStatus();
				throw error;
			}
		}
		await load();
	});
}
</script>

<template>
	<UCard>
		<DefineReviewBody v-slot="{ current }">
			<div class="space-y-3">
				<dl class="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
					<div v-for="key in counts.filter(key => current.action === 'send' || !['missing_email', 'sent', 'sending'].includes(key))" :key="key">
						<dt class="text-muted">{{ t(`eventCertificates.counts.${key}`) }}</dt>
						<dd class="font-semibold tabular-nums">{{ current.details[key] }}</dd>
					</div>
				</dl>
				<p class="text-sm text-muted">{{ t('eventCertificates.savedReview') }}</p>
				<p class="text-sm text-muted">{{ t(current.action === 'download' ? 'eventCertificates.printWarning' : 'eventCertificates.sendWarning') }}</p>
				<p v-if="current.details.sending" class="text-sm text-muted">{{ t('eventCertificates.sendingWarning') }}</p>
				<p v-if="overLimit" class="text-sm" role="alert">{{ t('eventCertificates.batch.limit', { limit: current.details.limit }) }}</p>
				<div class="flex flex-wrap gap-2">
					<UButton data-testid="certificate-confirm" :disabled="issuanceBlocked || !current.details.ready || overLimit || (current.action === 'send' && sendBlocked)" @click="confirm">{{ t(current.action === 'download' ? 'eventCertificates.confirmPrint' : 'eventCertificates.confirmSend') }}</UButton>
					<UButton variant="ghost" :disabled="busy" @click="cancelReview">{{ t('eventCertificates.cancel') }}</UButton>
				</div>
			</div>
		</DefineReviewBody>
		<div class="space-y-4">
			<div>
				<h2 class="font-semibold">{{ t('eventCertificates.title') }}</h2>
				<p class="text-sm text-muted">{{ t('eventCertificates.help') }}</p>
			</div>
			<UAlert v-if="failure" role="alert" color="error" :title="t(`eventCertificates.${failure}`)" />
			<p v-if="message" role="status" class="text-sm">{{ t(`eventCertificates.${message}`) }}</p>
			<UButton v-if="!saved && failure" variant="outline" :loading="busy" @click="run(load)">{{ t('eventManagement.retry') }}</UButton>
			<details v-if="saved" class="rounded-lg border border-default p-3">
				<summary class="cursor-pointer font-medium">{{ t('eventCertificates.settings') }} · {{ t(saved.enabled ? 'eventCertificates.on' : 'eventCertificates.off') }}</summary>
				<form :id="settingsFormId" class="mt-3 space-y-3" @submit.prevent="save">
					<USwitch v-model="draft.enabled" :disabled="busy" :label="t('eventCertificates.enable')" />
					<p class="text-sm text-muted">{{ t(saved.locked ? 'eventCertificates.locked' : 'eventCertificates.lockWarning') }}</p>
					<div class="flex flex-wrap gap-3">
						<UFormField :label="t('eventCertificates.prefix')">
							<UInput v-model="draft.prefix" :maxlength="24" :disabled="busy || saved.locked" />
						</UFormField>
						<UFormField :label="t('eventCertificates.start')">
							<UInput v-model="draft.start_number" inputmode="numeric" :maxlength="9" :disabled="busy || saved.locked" />
						</UFormField>
					</div>
					<UFormField v-if="!saved.locked" :label="t('eventCertificates.image')" :description="t('eventCertificates.imageHelp')">
						<UInput :key="fileKey" type="file" accept="image/jpeg,image/png" :disabled="busy" @change="selectFile" />
					</UFormField>
					<div v-if="!dirty || saved.has_image" class="flex flex-wrap gap-2">
						<UButton v-if="!dirty" type="submit" :loading="busy">{{ t('eventCertificates.save') }}</UButton>
						<UButton v-if="saved.has_image" type="button" :disabled="busy" variant="outline" @click="sample">{{ t('eventCertificates.sample') }}</UButton>
					</div>
				</form>
			</details>
			<div v-if="dirty" class="space-y-2">
				<p role="status" class="text-sm font-medium text-warning">{{ t('eventCertificates.unsaved') }}</p>
				<div class="flex flex-wrap gap-2">
					<UButton type="submit" :form="settingsFormId" :loading="busy">{{ t('eventCertificates.save') }}</UButton>
					<UButton type="button" variant="outline" :disabled="busy" @click="discard">{{ t('eventCertificates.discard') }}</UButton>
				</div>
			</div>
			<div v-if="delivery" class="space-y-1 text-sm" role="status">
				<p class="font-medium">{{ t(`eventCertificates.batch.${delivery.state}`) }}</p>
				<p>{{ t('eventCertificates.delivery', delivery) }}</p>
				<p v-if="delivery.pending || delivery.in_flight" class="text-muted">{{ t('eventCertificates.batch.pending', delivery) }}</p>
				<p v-if="delivery.uncertain" class="text-muted">{{ t('eventCertificates.sendingWarning') }}</p>
			</div>
			<div v-if="statusFailed" class="flex flex-wrap items-center gap-2 text-sm">
				<p>{{ t('eventCertificates.batch.unavailable') }}</p>
				<UButton size="xs" variant="outline" @click="refreshStatus(delivery?.state === 'running' ? delivery.id : undefined)">{{ t('eventManagement.retry') }}</UButton>
			</div>
			<template v-if="saved?.enabled">
				<div class="flex flex-wrap items-center gap-2 text-sm">
					<b>{{ t('eventCertificates.selected', { count: selected.length }) }}</b>
					<UButton v-if="selected.length" size="xs" variant="ghost" :disabled="busy" @click="emit('clear')">{{ t('eventCertificates.clear') }}</UButton>
					<span class="text-muted">{{ t(filtered ? 'eventCertificates.filtered' : 'eventCertificates.wholeEvent') }}</span>
				</div>
				<div class="flex flex-wrap gap-2">
					<UButton data-testid="certificate-download-all" icon="i-lucide-download" :disabled="issuanceBlocked" @click="inspect('download', 'all', $event)">{{ t('eventCertificates.downloadAll') }}</UButton>
					<UButton data-testid="certificate-download-selected" variant="outline" :disabled="issuanceBlocked || !selected.length" @click="inspect('download', 'selected', $event)">{{ t('eventCertificates.downloadSelected') }}</UButton>
					<UButton data-testid="certificate-send-all" variant="outline" icon="i-lucide-mail" :disabled="issuanceBlocked || sendBlocked" @click="inspect('send', 'all', $event)">{{ t('eventCertificates.sendAll') }}</UButton>
					<UButton variant="outline" :disabled="issuanceBlocked || sendBlocked || !selected.length" @click="inspect('send', 'selected', $event)">{{ t('eventCertificates.sendSelected') }}</UButton>
				</div>
				<p v-if="busy" class="text-sm text-muted" role="status">{{ t('eventCertificates.working') }}</p>
				<div v-if="review?.action === 'download'" class="space-y-3 rounded-lg border border-default bg-muted p-3" role="region" :aria-labelledby="printTitleId">
					<h3 :id="printTitleId" ref="printTitle" tabindex="-1" class="font-medium">{{ t('eventCertificates.reviewPrint') }} · {{ reviewScope }}</h3>
					<ReviewBody :current="review" />
				</div>
				<UModal :open="review?.action === 'send'" :title="t('eventCertificates.reviewSend')" :description="reviewScope" :content="{ onCloseAutoFocus: restoreSendFocus }" @update:open="!$event && clearReview()">
					<template #body>
						<ReviewBody v-if="review?.action === 'send'" :current="review" />
					</template>
				</UModal>
			</template>
		</div>
	</UCard>
</template>
