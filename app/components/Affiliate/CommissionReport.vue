<template>
	<div class="min-w-0 space-y-4">
		<p class="text-sm text-muted">{{ label('description') }}</p>
		<form class="space-y-3 rounded-lg border border-default p-4" data-testid="commission-filters" @submit.prevent="apply">
			<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
				<AffiliateCommissionFilterSelect v-model="draft.affiliate" kind="affiliate" />
				<UFormField :label="label('categoryLabel')">
					<USelect v-model="draft.category" data-testid="commission-category" :items="categories" class="w-full min-h-11" />
				</UFormField>
				<UFormField :label="label('from')">
					<UInput v-model="draft.from" type="date" data-testid="commission-from" class="w-full" :ui="{ base: 'min-h-11' }" />
				</UFormField>
				<UFormField :label="label('to')">
					<UInput v-model="draft.to" type="date" data-testid="commission-to" class="w-full" :ui="{ base: 'min-h-11' }" />
				</UFormField>
				<AffiliateCommissionFilterSelect v-if="draft.category === 'event'" v-model="draft.event" kind="event" />
			</div>
			<p class="text-sm text-muted">{{ label('dateHelp') }}</p>
			<p v-if="invalidDates" role="alert" class="text-sm text-error">{{ label('invalidDates') }}</p>
			<UButton type="submit" class="min-h-11" :disabled="invalidDates || (loading && !dirty)" :label="label('apply')" />
		</form>

		<p v-if="dirty" class="text-sm text-muted" role="status">{{ label('applyHelp') }}</p>
		<ZListingError v-else-if="error" :message="label('reportFailed')" @retry="load(page)" />
		<p v-else-if="!report" class="text-sm text-muted" role="status">{{ label('loading') }}</p>
		<template v-else>
			<section class="space-y-3" :aria-label="label('title')" :aria-busy="loading">
				<p class="text-sm text-muted">
					{{ report.from }} – {{ report.to }} · {{ label('generated') }} <time :datetime="report.generated_at">{{ timestamp(report.generated_at) }}</time>
				</p>
				<AffiliateCommissionTotals :summary="report.summary" :transaction-count="report.transaction_count" />
				<AffiliateCommissionRows :rows="report.rows" />
				<ZPagination v-if="report.total > report.page_size || report.page > 1" :page="report.page" :items-per-page="report.page_size" :total="report.total" :disabled="loading" @update:page="load" />
			</section>
			<AffiliateStatementPanel
				v-if="applied.affiliate_id && statementFilters"
				:key="JSON.stringify(applied)"
				:affiliate-id="applied.affiliate_id"
				:filters="statementFilters"
				:can-edit="canEdit"
				:is-admin="isAdmin"
			/>
			<p v-else class="text-sm text-muted">{{ label('chooseAffiliate') }}</p>
		</template>
	</div>
</template>

<script setup lang="ts">
import { commissionCategories } from '~/repository/modules/affiliate/request/commission-report.req';
import type { CommissionCategory, CommissionReportQuery } from '~/repository/modules/affiliate/request/commission-report.req';
import type { CommissionReportResponse } from '~/repository/modules/affiliate/response/commission-report.resp';

const props = defineProps<{ initialAffiliate?: string; canEdit: boolean; isAdmin: boolean }>();
const { $api } = useNuxtApp();
const { label, timestamp } = useCommissionDisplay();
const PAGE_SIZE = 25;
const draft = reactive({
	affiliate: props.initialAffiliate ?? '', category: 'all' as CommissionCategory | 'all', event: '', from: '', to: '',
});
const categories = computed(() => ['all', ...commissionCategories].map(value => ({ value, label: label(`category.${value}`) })));
const filters = computed<Omit<CommissionReportQuery, 'page' | 'page_size'>>(() => ({
	...(draft.affiliate ? { affiliate_id: draft.affiliate } : {}),
	...(draft.category !== 'all' ? { category: draft.category } : {}),
	...(draft.category === 'event' && draft.event ? { event_id: draft.event } : {}),
	...(draft.from && draft.to ? { from: draft.from, to: draft.to } : {}),
}));
const invalidDates = computed(() => Boolean(draft.from) !== Boolean(draft.to) || draft.from > draft.to);
const applied = ref(filters.value);
const dirty = computed(() => invalidDates.value || JSON.stringify(filters.value) !== JSON.stringify(applied.value));
const report = shallowRef<CommissionReportResponse>();
const error = ref(false);
const loading = ref(true);
const page = ref(1);
const statementFilters = computed(() => report.value && ({
	from: report.value.from,
	to: report.value.to,
	...(applied.value.category ? { category: applied.value.category } : {}),
	...(applied.value.event_id ? { event_id: applied.value.event_id } : {}),
}));
let version = 0;

async function load(nextPage: number) {
	if (dirty.value) return;
	const request = ++version;
	page.value = nextPage;
	loading.value = true;
	error.value = false;
	try {
		const result = await $api.affiliate.getCommissionReport({ ...applied.value, page: nextPage, page_size: report.value?.page_size ?? PAGE_SIZE });
		if (request !== version || dirty.value) return;
		// Let the server supply its Kuala Lumpur business-date default, then pin
		// the returned dates for pagination and the private statement snapshot.
		if (!applied.value.from) {
			draft.from = result.from;
			draft.to = result.to;
			applied.value = filters.value;
		}
		report.value = result;
	} catch {
		if (request === version && !dirty.value) error.value = true;
	} finally {
		if (request === version) loading.value = false;
	}
}

function apply() {
	if (invalidDates.value) return;
	applied.value = filters.value;
	report.value = undefined;
	void load(1);
}

watch(() => draft.category, (value) => {
	if (value !== 'event') draft.event = '';
});
onMounted(() => load(1));
onBeforeUnmount(() => {
	version++;
});
</script>
