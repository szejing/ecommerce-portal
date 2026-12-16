<template>
	<div class="w-full min-w-0 flex flex-col gap-4">
		<UAlert v-if="failure && !ticketEditorOpen && !cancelling && !emailOpen && !refundOpen" color="error" :title="failure" role="alert" />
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
			:state="form"
			:policies="policies"
			:cancelled="cancelled || !canEdit"
			:thumbnail-urls="thumbnailUrls"
			:thumbnail-dropzone-key="thumbnailDropzoneKey"
			:ticket-types="data?.ticket_types ?? []"
			:addon-rows="isFullPackage && data ? addonRows : undefined"
			:save-addons="saveAddons"
			:busy="busy"
			ticket-persisted
			:save-ticket-type="onSaveType"
			@submit="save"
			@files-selected="setPendingThumbnails"
			@addon-add="addAddon"
			@addon-assign="assignAddon"
			@addon-move="reorderAddon"
			@addon-remove="removeAddon"
		>
			<template #policy>
				<UCard v-if="data">
					<template #header><h2 class="font-semibold text-highlighted">{{ t('eventManagement.policy') }}</h2></template>
					<p class="mb-4 text-sm text-muted">{{ t('eventManagement.policyHelp') }}</p>
					<UButton v-if="data.policy_url" :to="data.policy_url" target="_blank" rel="noopener noreferrer" variant="soft" icon="i-lucide-file-text" class="mb-3">{{ t('eventManagement.viewPolicy') }}</UButton>
					<div v-if="!cancelled" class="flex flex-wrap items-end gap-3">
						<UFormField :label="t('eventManagement.uploadPdf')" :help="t('eventManagement.pdfLimit')"><UInput type="file" accept="application/pdf,.pdf" @change="policyFile = ($event.target as HTMLInputElement).files?.[0]" /></UFormField>
						<UButton variant="soft" class="min-h-11" :disabled="!policyFile" :loading="busy" @click="uploadPolicy">{{ t('eventManagement.uploadPolicy') }}</UButton>
					</div>
				</UCard>
			</template>
		</FormEventDetailsLayout>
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
		<UModal v-model:open="refundOpen" :title="t('eventManagement.refundTitle')" :description="t('eventManagement.refundDescription')">
			<template #body>
				<UForm :state="{ refundReference }" class="space-y-4" @submit="recordRefund">
					<UAlert v-if="failure" color="error" :title="failure" />
					<p class="text-sm">{{ t('eventManagement.selected', { count: refundTickets.length, id: orderFilter }) }}</p>
					<UFormField :label="t('eventManagement.refundReference')" required><UInput v-model="refundReference" required maxlength="120" class="w-full" /></UFormField>
					<template v-if="refundQuote">
						<UFormField v-if="refundQuote.cash_charge_max" :label="t('eventManagement.cashChargeRefund')" :help="t('eventManagement.cashChargeHelp')">
							<UInput v-model.number="cashChargeRefund" type="number" min="0" :max="refundQuote.cash_charge_max" step="0.01" class="w-full" />
						</UFormField>
						<p class="font-semibold tabular-nums">{{ t('eventManagement.refundTotal', { amount: formatMoney(refundTotal, refundQuote.currency_code) }) }}</p>
					</template>
					<UButton type="submit" color="error" :disabled="!refundQuote" :loading="busy">{{ t('eventManagement.recordRefund') }}</UButton>
				</UForm>
			</template>
		</UModal>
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
import { EventStatus } from 'yeppi-common';
import type { EventTicketTypeSave } from '~/components/Z/Modal/Event/TicketType.vue';

const props = defineProps<{ eventId: string }>();
const activeTab = defineModel<string>('activeTab', { required: true });
const { t } = useI18n();
const canManageSponsors = useCanManageSponsors();
const editor = useEventEditor(props.eventId, activeTab);
const {
	canManageMoney, isFullPackage, busy, failure, cancelling, policyFile, email, filters, query, canEdit,
	refundOpen, refundTickets, refundReference, refundQuote, cashChargeRefund, refundTotal, orderFilter,
	ticketPage, data, ticketList, ticketStatus, ticketError, loadTickets,
	form, policies, tabs, cancelled, formatMoney, save, saveType, setStatus, toggleRefund,
	openRefund, recordRefund, uploadPolicy, thumbnailUrls, thumbnailDropzoneKey, setPendingThumbnails,
	addonRequirement, addonQuantityMode, addonRows, addAddon, assignAddon, reorderAddon, removeAddon, saveAddons,
} = editor;
const { open: emailOpen, draft, preview, result, busy: emailBusy, failure: emailFailure, previewEmail, sendEmail } = email;
const previewOpen = defineModel<boolean>('previewOpen', { default: false });
const formRef = ref<{ submit: () => Promise<void> } | null>(null);
const ticketEditorOpen = ref(false);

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

function openEmail() {
	emailOpen.value = true;
}

function openCancel() {
	cancelling.value = true;
}

defineExpose({ submit, busy, publish, openEmail, openCancel });
await editor.ready;
</script>
