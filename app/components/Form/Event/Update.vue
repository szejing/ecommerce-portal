<template>
	<div class="container w-full mx-auto flex flex-col gap-4">
		<UBadge v-if="data" class="self-start" variant="subtle" :color="cancelled ? 'error' : data.status === EventStatus.PUBLISHED ? 'success' : 'neutral'">{{ t(`eventManagement.status.${data.status}`) }}</UBadge>
		<UAlert v-if="failure && !ticketEditorOpen && !cancelling && !emailOpen && !refundOpen" color="error" :title="failure" role="alert" />
		<UTabs v-if="data" v-model="activeTab" :items="tabs" :content="false" variant="link" :ui="{ list: 'overflow-x-auto', trigger: 'min-h-11 shrink-0' }" />
		<FormEventDetailsLayout
			v-show="activeTab === 'details'"
			ref="formRef"
			:state="form"
			:policies="policies"
			:cancelled="cancelled"
			:thumbnail-urls="thumbnailUrls"
			:thumbnail-dropzone-key="thumbnailDropzoneKey"
			:ticket-types="data?.ticket_types ?? []"
			@submit="save"
			@files-selected="setPendingThumbnails"
			@delete-image="removeThumbnail"
		>
			<template #ticket-types>
				<ZInputEventTicketTypesSection
					v-if="data"
					v-model:editor-open="ticketEditorOpen"
					:rows="data.ticket_types"
					:cancelled="cancelled"
					:busy="busy"
					persisted
					:failure="failure"
					@save="onSaveType"
				/>
			</template>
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
		<FormEventAddonsSection
			v-if="activeTab === 'addons' && isFullPackage && data"
			v-model:requirement="addonRequirement"
			v-model:quantity-mode="addonQuantityMode"
			:addons="addonRows"
			:cancelled="cancelled"
			:busy="busy"
			@add="addAddon"
			@move="reorderAddon"
			@remove="removeAddon"
			@save="saveAddons"
		/>
		<UCard v-else-if="activeTab === 'participants'">
			<template #header>
				<div class="flex flex-wrap items-center justify-between gap-3">
					<h2 class="font-semibold text-highlighted">{{ t('eventManagement.participants') }}</h2>
					<UButton v-if="canManageMoney" color="error" variant="soft" :disabled="!refundTickets.length" @click="openRefund">{{ t('eventManagement.recordRefund') }}</UButton>
				</div>
			</template>
			<p v-if="ticketStatus === 'pending'" role="status" class="text-sm text-muted">{{ t('eventManagement.loadingTickets') }}</p>
			<UAlert v-else-if="ticketError" color="error" :title="t('eventManagement.ticketListFailed')">
				<template #actions><UButton variant="soft" @click="loadTickets()">{{ t('eventManagement.retry') }}</UButton></template>
			</UAlert>
			<p v-else-if="!ticketList?.tickets.length" class="text-sm text-muted">{{ t('eventManagement.noPurchasedTickets') }}</p>
			<ul v-else class="divide-y divide-default">
				<li v-for="ticket in ticketList.tickets" :key="ticket.id" class="flex flex-wrap items-center justify-between gap-2 py-3">
					<div class="flex min-w-0 flex-1 items-center gap-3">
						<UCheckbox
							v-if="canManageMoney && !ticket.refunded" :model-value="refundTickets.some(row => row.id === ticket.id)"
							:disabled="!!orderFilter && orderFilter !== ticket.order_no" :aria-label="t('eventManagement.selectTicket', { name: ticket.participant_name || ticket.order_no })"
							@update:model-value="toggleRefund(ticket, $event)"
						/>
						<div class="min-w-0 wrap-anywhere">
							<p class="font-medium">{{ ticket.participant_name || t('eventManagement.unnamedParticipant') }}</p>
							<p v-if="ticket.holder_customer_no" class="text-sm text-muted">{{ t('eventManagement.holder', { id: ticket.holder_customer_no }) }}</p>
							<NuxtLink :to="`/orders/${ticket.order_no}?type=${ticket.record_type}`" class="text-sm text-primary hover:underline">{{ t('eventManagement.order', { id: ticket.order_no }) }}</NuxtLink>
						</div>
					</div>
					<UButton variant="ghost" size="sm" class="min-h-11" @click="admission.show(ticket.id)">{{ t('eventManagement.admission.title') }}</UButton>
					<UBadge variant="soft" :color="ticket.refunded ? 'error' : 'neutral'" class="capitalize">{{ t(`eventManagement.ticketStatus.${ticket.refunded ? 'refunded' : ticket.status}`) }}</UBadge>
				</li>
			</ul>
			<div v-if="(ticketList?.total ?? 0) > 25 || ticketPage > 1" class="section-pagination mt-4">
				<ZPagination v-model:page="ticketPage" :total="ticketList?.total ?? 0" :items-per-page="25" :disabled="ticketStatus === 'pending'" />
			</div>
		</UCard>
		<ZModalEventAdmissionHistory
			v-model:open="historyOpen"
			v-model:page="historyPage"
			:rows="history?.history ?? []"
			:total="history?.total ?? 0"
			:busy="historyStatus === 'pending'"
			:failed="Boolean(historyError)"
			@retry="reloadHistory()"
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
import type { EventTicketTypeInput } from '~/utils/event-form';

const props = defineProps<{ eventId: string }>();
const activeTab = defineModel<string>('activeTab', { required: true });
const { t } = useI18n();
const editor = useEventEditor(props.eventId, activeTab);
const {
	canManageMoney, isFullPackage, busy, failure, cancelling, policyFile, email, admission,
	refundOpen, refundTickets, refundReference, refundQuote, cashChargeRefund, refundTotal, orderFilter,
	ticketPage, data, ticketList, ticketStatus, ticketError, loadTickets,
	form, policies, tabs, cancelled, formatMoney, save, saveType, setStatus, toggleRefund,
	openRefund, recordRefund, uploadPolicy, thumbnailUrls, thumbnailDropzoneKey, setPendingThumbnails, removeThumbnail,
	addonRequirement, addonQuantityMode, addonRows, addAddon, reorderAddon, removeAddon, saveAddons,
} = editor;
const { open: emailOpen, draft, preview, result, busy: emailBusy, failure: emailFailure, previewEmail, sendEmail } = email;
const { open: historyOpen, page: historyPage, data: history, status: historyStatus, error: historyError, reload: reloadHistory } = admission;
const formRef = ref<{ submit: () => Promise<void> } | null>(null);
const ticketEditorOpen = ref(false);

watch(ticketEditorOpen, (open) => {
	if (open) failure.value = '';
});

async function onSaveType(payload: { id: string | null; input: EventTicketTypeInput }) {
	await saveType(payload.input, payload.id);
	if (!failure.value) ticketEditorOpen.value = false;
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
