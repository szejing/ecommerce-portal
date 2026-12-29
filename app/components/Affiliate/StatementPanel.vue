<template>
	<UCard>
		<template #header><h2 class="font-semibold">{{ label('privateStatement') }}</h2></template>
		<div class="space-y-4">
			<p class="text-sm text-muted">{{ label('statementHelp') }}</p>
			<p v-if="recipientLoading" class="text-sm text-muted" role="status">{{ label('loading') }}</p>
			<ZListingError v-else-if="recipientError" :message="label('recipientFailed')" @retry="loadRecipient" />
			<template v-else-if="recipient">
				<p v-if="!recipient.masked_email" class="text-sm text-muted">{{ label('noRecipient') }}</p>
				<p v-else class="flex flex-wrap items-center gap-2 text-sm">
					<span>{{ label('recipient') }}: <b>{{ recipient.masked_email }}</b></span>
					<UBadge :color="recipient.verified ? 'success' : 'warning'" variant="subtle">{{ label(recipient.verified ? 'verified' : 'notVerified') }}</UBadge>
				</p>
				<template v-if="recipient.masked_email && !recipient.verified">
					<p v-if="!canVerify" class="text-sm text-muted">{{ label('adminVerification') }}</p>
					<div v-else class="space-y-2">
						<UButton data-testid="statement-challenge" color="neutral" variant="outline" class="min-h-11" :disabled="Boolean(busy)" :loading="busy === 'challenge'" :label="label('requestCode')" @click="challenge" />
						<p v-if="challengeSent" class="text-sm text-muted" role="status">{{ label('challengeSent') }}</p>
						<form data-testid="statement-verify" class="flex flex-wrap items-end gap-2" @submit.prevent="verify">
							<UFormField :label="label('verificationCode')">
								<UInput v-model="code" data-testid="statement-code" autocomplete="one-time-code" inputmode="numeric" maxlength="16" :disabled="Boolean(busy)" :ui="{ base: 'min-h-11' }" />
							</UFormField>
							<UButton type="submit" class="min-h-11" :loading="busy === 'verify'" :disabled="Boolean(busy) || !code.trim()" :label="label('verifyCode')" />
						</form>
					</div>
				</template>
				<UButton v-if="canPreview" data-testid="statement-preview" class="min-h-11" :loading="busy === 'preview'" :disabled="Boolean(busy)" :label="label('preview')" @click="loadPreview" />
			</template>
			<UAlert v-if="actionError" color="error" role="alert" :title="label(actionError)" />

			<section v-if="preview" class="space-y-3 rounded-lg border border-default p-3" :aria-label="label('preview')">
				<h3 class="font-semibold">{{ label('preview') }}</h3>
				<p class="text-sm">{{ label('recipient') }}: <b>{{ preview.masked_email || label('unavailable') }}</b></p>
				<p class="text-sm text-muted">{{ preview.from }} – {{ preview.to }} · {{ label(`category.${filters.category || 'all'}`) }}<template v-if="filters.event_id"> · {{ preview.rows.find(row => row.event_name)?.event_name || filters.event_id }}</template></p>
				<p class="text-sm text-muted">{{ label('generated') }} <time :datetime="preview.generated_at">{{ timestamp(preview.generated_at) }}</time></p>
				<AffiliateCommissionTotals :summary="preview.summary" :transaction-count="preview.transaction_count" />
				<AffiliateCommissionRows :rows="preview.rows" hide-affiliate />
				<UAlert v-if="preview.status !== 'draft'" role="status" :title="label(`delivery.${preview.status}`)" :description="label(`deliveryHelp.${preview.status}`)" :color="preview.status === 'sent' ? 'success' : 'warning'" />
				<UModal v-if="canSend" v-model:open="confirmOpen" :title="label('confirmTitle')" :description="t('affiliateCommission.confirmHelp', { email: preview.masked_email })">
					<UButton data-testid="statement-review-send" class="min-h-11" :disabled="Boolean(busy)" :label="label('reviewSend')" />
					<template #footer>
						<UButton color="neutral" variant="outline" class="min-h-11" :label="t('common.cancel')" @click="confirmOpen = false" />
						<UButton data-testid="statement-confirm-send" class="min-h-11" :disabled="Boolean(busy)" :label="label('send')" @click="send" />
					</template>
				</UModal>
			</section>

			<section class="space-y-2 border-t border-default pt-3" :aria-label="label('history')" :aria-busy="historyLoading">
				<div class="flex items-center justify-between gap-2">
					<h3 class="font-semibold">{{ label('history') }}</h3>
					<UButton color="neutral" variant="outline" class="min-h-11" :loading="historyLoading" :disabled="busy === 'send'" :label="label('refreshHistory')" @click="loadHistory" />
				</div>
				<p v-if="historyError" class="text-sm text-error" role="alert">{{ label('historyFailed') }}</p>
				<p v-else-if="!historyLoading && !history.length" class="text-sm text-muted">{{ label('noHistory') }}</p>
				<ul v-else class="divide-y divide-default">
					<li v-for="item in history" :key="item.id" class="space-y-1 py-2 text-sm">
						<div class="flex flex-wrap items-center gap-2">
							<UBadge variant="subtle" :color="item.status === 'sent' ? 'success' : 'neutral'">{{ label(`delivery.${item.status}`) }}</UBadge>
							<b>{{ item.masked_email || label('unavailable') }}</b>
						</div>
						<p>{{ item.from }} – {{ item.to }} · {{ t('affiliateCommission.transactionCount', { count: n(item.transaction_count) }) }}</p>
						<p class="text-muted">{{ label('generated') }} <time :datetime="item.generated_at">{{ timestamp(item.generated_at) }}</time></p>
						<p v-if="item.sent_at" class="text-muted">{{ label('delivery.sent') }}: <time :datetime="item.sent_at">{{ timestamp(item.sent_at) }}</time></p>
						<p v-if="item.status === 'delivery_unknown' || item.status === 'failed' || item.status === 'sending'" class="text-muted">{{ label(`deliveryHelp.${item.status}`) }}</p>
					</li>
				</ul>
			</section>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import type { StatementFilters } from '~/repository/modules/affiliate/request/commission-report.req';
import type { StatementPreview, StatementRecipient, StatementRecord } from '~/repository/modules/affiliate/response/commission-report.resp';

// The parent keys this panel by affiliate and the applied report scope (not the page).
const props = defineProps<{ affiliateId: string; filters: StatementFilters; canEdit: boolean; isAdmin: boolean }>();
const { $api } = useNuxtApp();
const { t } = useI18n();
const { label, timestamp, n } = useCommissionDisplay();
const recipient = ref<StatementRecipient>();
const recipientLoading = ref(false);
const recipientError = ref(false);
const history = ref<StatementRecord[]>([]);
const historyLoading = ref(false);
const historyError = ref(false);
const preview = shallowRef<StatementPreview>();
const confirmOpen = ref(false);
const actionError = ref('');
const challengeSent = ref(false);
const code = ref('');
const busy = ref<'challenge' | 'verify' | 'preview' | 'send'>();
const canVerify = computed(() => Boolean(props.isAdmin && recipient.value?.can_verify && recipient.value.masked_email && !recipient.value.verified));
const canPreview = computed(() => Boolean(props.canEdit && recipient.value?.verified && recipient.value.masked_email && preview.value?.status !== 'sending' && preview.value?.status !== 'delivery_unknown'));
const canSend = computed(() => Boolean(canPreview.value && preview.value?.status === 'draft' && preview.value.transaction_count > 0 && preview.value.masked_email === recipient.value?.masked_email));
let active = true;
let historyRequest = 0;

async function loadRecipient() {
	recipientLoading.value = true;
	recipientError.value = false;
	try {
		const result = await $api.affiliate.getStatementRecipient(props.affiliateId);
		if (active) recipient.value = result;
	} catch {
		if (active) recipientError.value = true;
	} finally {
		if (active) recipientLoading.value = false;
	}
}

async function loadHistory() {
	const request = ++historyRequest;
	historyLoading.value = true;
	historyError.value = false;
	try {
		const result = await $api.affiliate.getStatements(props.affiliateId);
		if (!active || request !== historyRequest) return;
		history.value = result.statements;
		const current = preview.value;
		const latest = current && result.statements.find(item => item.id === current.id);
		if (current && latest && (current.status === 'sending' || current.status === 'delivery_unknown') && latest.status !== 'draft') {
			preview.value = { ...current, status: latest.status };
		}
	} catch {
		if (active && request === historyRequest) historyError.value = true;
	} finally {
		if (active && request === historyRequest) historyLoading.value = false;
	}
}

async function challenge() {
	if (!canVerify.value || busy.value) return;
	busy.value = 'challenge';
	actionError.value = '';
	challengeSent.value = false;
	code.value = '';
	try {
		await $api.affiliate.challengeStatementRecipient(props.affiliateId);
		if (active) challengeSent.value = true;
	} catch {
		if (active) actionError.value = 'challengeFailed';
	} finally {
		if (active) busy.value = undefined;
	}
}

async function verify() {
	const entered = code.value.trim();
	if (!canVerify.value || busy.value || !entered) return;
	busy.value = 'verify';
	actionError.value = '';
	try {
		const result = await $api.affiliate.verifyStatementRecipient(props.affiliateId, entered);
		if (!active) return;
		recipient.value = result;
		if (!result.verified) actionError.value = 'verificationFailed';
	} catch {
		if (active) actionError.value = 'verificationFailed';
	} finally {
		if (active) {
			code.value = '';
			busy.value = undefined;
		}
	}
}

async function loadPreview() {
	if (!canPreview.value || busy.value) return;
	busy.value = 'preview';
	actionError.value = '';
	preview.value = undefined;
	try {
		const result = await $api.affiliate.previewStatement(props.affiliateId, props.filters);
		if (!active) return;
		preview.value = result;
		if (result.masked_email !== recipient.value?.masked_email) {
			actionError.value = 'recipientChanged';
			await loadRecipient();
			preview.value = undefined;
		}
		void loadHistory();
	} catch {
		if (active) actionError.value = 'previewFailed';
	} finally {
		if (active) busy.value = undefined;
	}
}

async function send() {
	const current = preview.value;
	if (!active || !confirmOpen.value || !canSend.value || busy.value || !current) return;
	busy.value = 'send';
	confirmOpen.value = false;
	actionError.value = '';
	preview.value = { ...current, status: 'sending' };
	try {
		const result = await $api.affiliate.sendStatement(props.affiliateId, current.id);
		if (active) preview.value = { ...current, status: result.id === current.id && result.status !== 'draft' ? result.status : 'delivery_unknown' };
	} catch (error) {
		if (!active) return;
		const failure = error as { statusCode?: number; metadata?: { code?: string } } | null;
		if (failure?.statusCode === 409 && failure.metadata?.code === 'AFFILIATE_STATEMENT_RECIPIENT_CHANGED') {
			// The backend rejected the draft before claiming delivery.
			preview.value = undefined;
			recipient.value = undefined;
			challengeSent.value = false;
			code.value = '';
			actionError.value = 'recipientChanged';
			await loadRecipient();
		} else {
			// The upstream may have sent the message before the connection failed.
			// Never offer the same send again; only refresh the recorded status.
			preview.value = { ...current, status: 'delivery_unknown' };
		}
	} finally {
		if (active) {
			busy.value = undefined;
			void loadHistory();
		}
	}
}

onMounted(() => {
	void loadRecipient();
	void loadHistory();
});
onBeforeUnmount(() => {
	active = false;
});
</script>
