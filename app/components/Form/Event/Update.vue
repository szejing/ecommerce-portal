<template>
	<div class="w-full min-w-0 flex flex-col gap-4">
		<UAlert v-if="failure && !ticketEditorOpen && !cancelling && !emailOpen" color="error" :title="failure" role="alert" />
		<UTabs
			v-if="data"
			v-model="activeTab"
			:items="tabs"
			:content="false"
			variant="link"
			:ui="{
				list: 'w-full min-w-0',
				trigger: 'min-h-11 max-sm:flex-1 max-sm:justify-center max-sm:px-1 max-sm:text-xs',
				leadingIcon: 'max-sm:hidden',
				label: 'whitespace-normal wrap-anywhere',
			}"
		/>
		<FormEventDetailsLayout
			v-show="activeTab === 'details'"
			ref="formRef"
			v-model:preview-open="previewOpen"
			v-model:ticket-editor-open="ticketEditorOpen"
			v-model:addon-requirement="addonRequirement"
			v-model:addon-quantity-mode="addonQuantityMode"
			v-model:policy-file="policyFile"
			:state="form"
			:policies="policies"
			:cancelled="cancelled || !canEdit"
			:thumbnail-urls="thumbnailUrls"
			:thumbnail-dropzone-key="thumbnailDropzoneKey"
			:ticket-types="data?.ticket_types ?? []"
			:addon-rows="isFullPackage && data ? addonRows : undefined"
			:save-addons="saveAddons"
			:policy-url="data?.policy_url ? `/merchant/events/${encodeURIComponent(eventId)}/policy` : null"
			:upload-policy="data ? uploadPolicy : undefined"
			:busy="busy"
			ticket-persisted
			:save-ticket-type="onSaveType"
			@submit="save"
			@files-selected="setPendingThumbnails"
			@addon-add="addAddon"
			@addon-assign="assignAddon"
			@addon-move="reorderAddon"
			@addon-remove="removeAddon"
		/>
		<FormEventSponsors v-if="activeTab === 'sponsors' && data && canManageSponsors" :event="data" :cancelled="cancelled || !canEdit" @assigned="data.sponsors = $event" />
		<FormEventParticipants
			v-if="activeTab === 'participants'"
			v-model:page="ticketPage"
			v-model:filters="filters"
			:event-id="eventId"
			:ticket-types="data?.ticket_types ?? []"
			:result="ticketList"
			:busy="ticketStatus === 'pending'"
			:failed="Boolean(ticketError)"
			:full="canManageMoney"
			:selected="refundTickets"
			:query="query"
			@toggle="toggleRefund"
			@refund="openRefund"
			@retry="loadTickets()"
		/>
		<FormEventAffiliates
			v-if="activeTab === 'affiliates' && data && canViewAffiliates"
			:event-id="eventId"
			:merchant-id="merchantId"
			:published="data.status === EventStatus.PUBLISHED"
			:can-edit="canEditAffiliates && !cancelled"
		/>
		<ZModalEventUpdateEmail
			v-if="canManageMoney"
			v-model:open="emailOpen"
			v-model:subject="draft.subject"
			v-model:message="draft.message"
			:preview="preview"
			:result="result"
			:busy="emailBusy"
			:failure="emailFailure"
			@preview="previewEmail"
			@send="sendEmail"
		/>
		<UModal v-model:open="cancelling" :title="t('eventManagement.cancelTitle')" :description="t('eventManagement.cancelDescription')">
			<template #footer>
				<UAlert v-if="failure" color="error" :title="failure" role="alert" />
				<UButton variant="ghost" @click="cancelling = false">{{ t('eventManagement.keep') }}</UButton>
				<UButton color="error" :loading="busy" @click="setStatus(EventStatus.CANCELLED)">{{ t('eventManagement.cancel') }}</UButton>
			</template>
		</UModal>
	</div>
</template>

<script setup lang="ts">
import { EventStatus, KEY } from 'yeppi-common';
import { LazyZModalEventRefund } from '#components';
import type { EventTicketTypeSave } from '~/components/Z/Modal/Event/TicketType.vue';

const props = defineProps<{ eventId: string }>();
const activeTab = defineModel<string>('activeTab', { required: true });
const { t } = useI18n();
const merchantId = useCookie<string | null>(KEY.X_MERCHANT_ID);
const canManageSponsors = useCanManageSponsors();
const editor = useEventEditor(props.eventId, activeTab);
const {
	canManageMoney,
	isFullPackage,
	busy,
	failure,
	cancelling,
	policyFile,
	email,
	filters,
	query,
	canEdit,
	canViewAffiliates,
	canEditAffiliates,
	refundTickets,
	orderFilter,
	ticketPage,
	data,
	ticketList,
	ticketStatus,
	ticketError,
	loadTickets,
	form,
	policies,
	tabs,
	cancelled,
	save,
	saveType,
	setStatus,
	toggleRefund,
	uploadPolicy,
	thumbnailUrls,
	thumbnailDropzoneKey,
	setPendingThumbnails,
	addonRequirement,
	addonQuantityMode,
	addonRows,
	addAddon,
	assignAddon,
	reorderAddon,
	removeAddon,
	saveAddons,
} = editor;
const { open: emailOpen, draft, preview, result, busy: emailBusy, failure: emailFailure, previewEmail, sendEmail } = email;
const previewOpen = defineModel<boolean>('previewOpen', { default: false });
const formRef = ref<{ submit: () => Promise<void> } | null>(null);
const ticketEditorOpen = ref(false);
const overlay = useOverlay();
const refundOpening = ref(false);

watch(ticketEditorOpen, (open) => {
	if (open) failure.value = '';
});

async function onSaveType(payload: EventTicketTypeSave) {
	await saveType(payload.input, payload.id);
	return failure.value;
}

function submit() {
	return formRef.value?.submit();
}

function publish() {
	return setStatus(EventStatus.PUBLISHED);
}

async function openRefund() {
	const orderNo = orderFilter.value;
	if (refundOpening.value || !orderNo || !refundTickets.value.length) return;
	refundOpening.value = true;
	const modal = overlay.create(LazyZModalEventRefund, {
		destroyOnClose: true,
		props: {
			eventId: props.eventId,
			orderNo,
			count: refundTickets.value.length,
			ticketIds: refundTickets.value.map((row) => row.id),
		},
	});
	try {
		const recorded = await modal.open().result;
		if (recorded) {
			refundTickets.value = [];
			await loadTickets();
		}
	} finally {
		refundOpening.value = false;
	}
}

function openEmail() {
	emailOpen.value = true;
}

function openCancel() {
	cancelling.value = true;
}

defineExpose({ submit, busy, publish, openEmail, openCancel });
await editor.ready;
</script>
