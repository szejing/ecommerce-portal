<template>
	<ZPagePanel id="affiliate-requests" :title="t('affiliateRequests.title')" back-to="/marketing/affiliates">
		<div class="max-w-4xl space-y-4">
			<USelect v-model="statusFilter" :items="statusOptions" :aria-label="t('affiliateRequests.status')" />
			<ZListingError v-if="error" :message="getErrorResponseMessage(error, t('affiliateRequests.loadError'))" @retry="refresh()" />
			<p v-else-if="pending" role="status">{{ t('affiliateRequests.loading') }}</p>
			<p v-else-if="!queue?.requests.length" class="text-muted">{{ t('affiliateRequests.empty') }}</p>
			<ul v-else class="divide-y divide-default rounded-lg border border-default">
				<li v-for="row in queue.requests" :key="row.id" class="flex flex-wrap items-center justify-between gap-3 p-4">
					<div class="min-w-0 wrap-anywhere">
						<p class="font-medium">{{ row.customer_name || row.customer_no }}</p>
						<p class="text-sm text-muted">{{ row.customer_no }} · {{ new Date(row.created_at).toLocaleDateString() }}</p>
					</div>
					<div class="flex flex-wrap items-center gap-2">
						<UBadge :color="row.status === 'approved' ? 'success' : row.status === 'rejected' ? 'error' : 'warning'" variant="soft">
							{{ t(`affiliateRequests.${row.status}`) }}
						</UBadge>
						<UButton v-if="row.affiliate_id" :to="`/marketing/affiliates/${row.affiliate_id}`" variant="outline" :label="t('affiliateRequests.openAffiliate')" />
						<template v-if="canEdit && row.status === 'pending'">
							<UButton variant="soft" :label="t('affiliateRequests.approve')" @click="openDecision(row, 'approved')" />
							<UButton color="error" variant="soft" :label="t('affiliateRequests.reject')" @click="openDecision(row, 'rejected')" />
						</template>
					</div>
				</li>
			</ul>
			<UPagination v-if="queue && (queue.total > queue.page_size || page > 1)" v-model:page="page" :total="queue.total" :items-per-page="queue.page_size" :disabled="pending" />
		</div>

		<UModal v-if="canEdit" v-model:open="decisionOpen" :title="t(decisionLabel)" :description="t('affiliateRequests.confirm', { customer: selected?.customer_name || selected?.customer_no })" :dismissible="!saving">
			<template #body>
				<UFormField v-if="decision === 'approved'" :label="t('affiliateRequests.initialTier')" :hint="t('affiliateRequests.tierHint')">
					<USelect v-model="tierId" :items="tierOptions" :loading="loadingTiers" :disabled="loadingTiers || saving" />
				</UFormField>
				<p v-if="decisionError" role="alert" class="mt-2 text-error">{{ decisionError }}</p>
			</template>
			<template #footer>
				<UButton color="neutral" variant="outline" :disabled="saving" :label="t('common.cancel')" @click="decisionOpen = false" />
				<UButton :color="decision === 'approved' ? 'primary' : 'error'" :loading="saving" :disabled="loadingTiers || decisionConflict" :label="t(decisionLabel)" @click="saveDecision" />
			</template>
		</UModal>
	</ZPagePanel>
</template>

<script setup lang="ts">
import { getErrorResponse, getErrorResponseMessage } from 'yeppi-common';
import type { GetAffiliateTiersResponse } from '~/repository/modules/affiliate/response/affiliate.resp';

const { t } = useI18n();
const auth = useAuthStore();
const { platform } = usePlatformShell();
if (platform.value !== 'wemotoo') throw createError({ statusCode: 404 });
useHead({ title: () => t('affiliateRequests.title') });
const canEdit = computed(() => auth.canUseStaffPermission('marketing.affiliates.edit'));

type Decision = 'approved' | 'rejected';
type RequestStatus = Decision | 'pending';
type QueueRow = {
	id: string;
	customer_no: string;
	customer_name: string | null;
	status: RequestStatus;
	created_at: string;
	affiliate_id: string | null;
};
type Queue = { requests: QueueRow[]; total: number; page_size: number };
const statuses = ['pending', 'approved', 'rejected'] as const;
const statusOptions = computed(() => statuses.map(value => ({ value, label: t(`affiliateRequests.${value}`) })));
const statusFilter = ref<RequestStatus>('pending');
const page = ref(1);
watch(statusFilter, () => {
	page.value = 1;
}, { flush: 'sync' });
const { data: queue, pending, error, refresh } = useAsyncData('merchant-affiliate-requests',
	(_nuxt, { signal }) => $fetch<Queue>('/merchant/affiliates/requests', { query: { page: page.value, status: statusFilter.value }, signal }),
	{ server: false, watch: [page, statusFilter] });

const selected = ref<QueueRow>();
const decision = ref<Decision>('approved');
const decisionOpen = ref(false);
const decisionError = ref('');
const decisionConflict = ref(false);
const saving = ref(false);
const tierId = ref<number | 'none'>('none');
const tiers = ref<GetAffiliateTiersResponse['tiers']>([]);
const loadingTiers = ref(false);
const tierOptions = computed(() => [
	{ label: t('affiliateRequests.noTier'), value: 'none' as const },
	...tiers.value.map(tier => ({ label: tier.name, value: tier.id })),
]);
const decisionLabel = computed(() => decision.value === 'approved' ? 'affiliateRequests.approve' : 'affiliateRequests.reject');

async function openDecision(row: QueueRow, nextDecision: Decision) {
	selected.value = row;
	decision.value = nextDecision;
	decisionError.value = '';
	decisionConflict.value = false;
	tierId.value = 'none';
	decisionOpen.value = true;
	if (nextDecision !== 'approved') return;
	loadingTiers.value = true;
	tiers.value = [];
	try {
		const result = await $fetch<GetAffiliateTiersResponse>('/merchant/affiliates/tiers');
		if (!Array.isArray(result.tiers)) throw new Error('Affiliate tiers unavailable');
		tiers.value = result.tiers;
	} catch {
		decisionError.value = t('affiliateRequests.tiersError');
	} finally {
		loadingTiers.value = false;
	}
}

async function saveDecision() {
	if (!selected.value || !canEdit.value || saving.value || loadingTiers.value || decisionConflict.value) return;
	saving.value = true;
	decisionError.value = '';
	try {
		await $fetch(`/merchant/affiliates/requests/${selected.value.id}`, {
			method: 'PATCH',
			body: { decision: decision.value, tier_id: decision.value === 'approved' && tierId.value !== 'none' ? tierId.value : undefined },
		});
		decisionOpen.value = false;
		if (queue.value?.requests.length === 1 && page.value > 1) page.value--;
		else await refresh();
	} catch (error) {
		decisionError.value = getErrorResponseMessage(error, t('affiliateRequests.saveError'));
		const status = getErrorResponse(error)?.statusCode
			?? (error && typeof error === 'object' && 'statusCode' in error ? error.statusCode : undefined);
		if (status === 409) {
			decisionConflict.value = true;
			await refresh();
			if (queue.value) {
				const lastPage = Math.max(1, Math.ceil(queue.value.total / queue.value.page_size));
				if (page.value > lastPage) page.value = lastPage;
			}
		}
	} finally {
		saving.value = false;
	}
}
</script>
