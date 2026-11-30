<template>
	<div class="container w-full mx-auto flex flex-col gap-4">
		<UBadge v-if="data" class="self-start" variant="subtle" :color="cancelled ? 'error' : data.status === EventStatus.PUBLISHED ? 'success' : 'neutral'">{{ t(`eventManagement.status.${data.status}`) }}</UBadge>
		<UAlert v-if="failure && !typeOpen && !cancelling && !emailOpen && !refundOpen" color="error" :title="failure" role="alert" />
		<UTabs v-if="data" v-model="activeTab" :items="tabs" :content="false" variant="link" :ui="{ list: 'overflow-x-auto', trigger: 'min-h-11 shrink-0' }" />
		<FormEventDetailsLayout
			v-show="activeTab === 'details'"
			ref="formRef"
			:state="form"
			:policies="policies"
			:cancelled="cancelled"
			:thumbnail-urls="thumbnailUrls"
			:thumbnail-dropzone-key="thumbnailDropzoneKey"
			@submit="save"
			@files-selected="setPendingThumbnails"
			@delete-image="removeThumbnail"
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
		<UCard v-if="activeTab === 'types' && data">
			<template #header>
				<div class="flex flex-wrap items-center justify-between gap-3">
					<h2 class="font-semibold text-highlighted">{{ t('eventManagement.ticketTypes') }}</h2>
					<UButton v-if="!cancelled" icon="i-lucide-plus" class="min-h-11" @click="openType()">{{ t('eventManagement.newTicketType') }}</UButton>
				</div>
			</template>
			<p v-if="!data.ticket_types.length" class="text-sm text-muted">{{ t('eventManagement.noTicketTypes') }}</p>
			<ul v-else class="divide-y divide-default">
				<li v-for="row in data.ticket_types" :key="row.id" class="flex flex-wrap items-center justify-between gap-3 py-3">
					<div class="min-w-0">
						<p class="break-words font-medium">{{ row.name }} <UBadge v-if="!row.is_active" variant="soft" color="neutral">{{ t('eventManagement.inactive') }}</UBadge></p>
						<p class="text-sm text-muted tabular-nums">{{ formatMoney(row.price, row.currency_code) }}<span v-if="row.early_bird_price !== null"> · {{ t('eventManagement.earlyBird', { price: formatMoney(row.early_bird_price, row.currency_code) }) }}</span></p>
					</div>
					<UButton v-if="!cancelled" variant="ghost" class="min-h-11" :aria-label="t('eventManagement.editNamed', { name: row.name })" @click="openType(row)">{{ t('eventManagement.edit') }}</UButton>
				</li>
			</ul>
		</UCard>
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
		<UModal v-model:open="typeOpen" :title="editType ? t('eventManagement.editTicketType') : t('eventManagement.newTicketType')">
			<template #body>
				<UForm :state="type" class="space-y-4" @submit="saveType">
					<UAlert v-if="failure" color="error" :title="failure" role="alert" />
					<UFormField :label="t('eventManagement.ticketName')" name="name" required><UInput v-model="type.name" class="w-full" required /></UFormField>
					<div class="grid gap-3 sm:grid-cols-2">
						<UFormField :label="t('eventManagement.code')" name="code" required><UInput v-model="type.code" class="w-full" maxlength="30" required /></UFormField>
						<UFormField :label="t('eventManagement.currency')" name="currency_code" required><UInput v-model="type.currency_code" class="w-full" maxlength="3" required /></UFormField>
						<UFormField :label="t('eventManagement.price')" name="price" required><UInput v-model.number="type.price" class="w-full" type="number" min="0" step="0.01" required /></UFormField>
						<UFormField :label="t('eventManagement.earlyPrice')" name="early_bird_price"><UInput :model-value="type.early_bird_price?.toString() ?? ''" class="w-full" type="number" min="0" step="0.01" @update:model-value="type.early_bird_price = $event === '' ? null : Number($event)" /></UFormField>
					</div>
					<UCheckbox v-model="type.is_active" :label="t('eventManagement.available')" />
					<div class="flex justify-end gap-2"><UButton variant="ghost" @click="typeOpen = false">{{ t('eventManagement.close') }}</UButton><UButton type="submit" :loading="busy">{{ t('eventManagement.saveType') }}</UButton></div>
				</UForm>
			</template>
		</UModal>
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

const props = defineProps<{ eventId: string }>();
const activeTab = defineModel<string>('activeTab', { required: true });
const { t } = useI18n();
const editor = useEventEditor(props.eventId, activeTab);
const {
	canManageMoney, busy, failure, cancelling, policyFile, email, admission,
	refundOpen, refundTickets, refundReference, refundQuote, cashChargeRefund, refundTotal, orderFilter,
	editType, typeOpen, ticketPage, data, ticketList, ticketStatus, ticketError, loadTickets,
	form, type, policies, tabs, cancelled, formatMoney, save, openType, saveType, setStatus, toggleRefund,
	openRefund, recordRefund, uploadPolicy, thumbnailUrls, thumbnailDropzoneKey, setPendingThumbnails, removeThumbnail,
} = editor;
const { open: emailOpen, draft, preview, result, busy: emailBusy, failure: emailFailure, previewEmail, sendEmail } = email;
const { open: historyOpen, page: historyPage, data: history, status: historyStatus, error: historyError, reload: reloadHistory } = admission;
const formRef = ref<{ submit: () => Promise<void> } | null>(null);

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
