<template>
	<p v-if="!rows.length" class="text-sm text-muted">{{ label('noTransactions') }}</p>
	<div v-else class="overflow-x-auto rounded-lg border border-default" tabindex="0" role="region" :aria-label="label('transactions')">
		<table class="w-full divide-y divide-default text-sm">
			<thead class="bg-elevated text-left">
				<tr>
					<th v-for="column in columns" :key="column" scope="col" class="px-3 py-2">{{ label(column) }}</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-default">
				<tr v-for="(row, index) in rows" :key="index" class="align-top">
					<th scope="row" class="px-3 py-2 text-left font-medium">{{ row.order_no }}</th>
					<td v-if="!hideAffiliate" class="px-3 py-2">{{ row.affiliate_slug }}</td>
					<td class="px-3 py-2">
						{{ label(`category.${row.category}`) }}
						<div v-if="row.event_name || row.event_id" class="text-muted">{{ row.event_name || row.event_id }}</div>
					</td>
					<td class="whitespace-nowrap px-3 py-2">
						<time :datetime="row.recorded_at">{{ timestamp(row.recorded_at) }}</time>
						<div class="text-muted">{{ label(`dateBasis.${row.date_basis}`) }}</div>
					</td>
					<td class="whitespace-nowrap px-3 py-2">{{ money(row.eligible_net_sales, row.currency_code) }}</td>
					<td class="whitespace-nowrap px-3 py-2">{{ money(row.commission, row.currency_code) }}</td>
					<td class="min-w-32 px-3 py-2">
						<UBadge variant="subtle" :color="row.status === 'needs_review' ? 'warning' : 'neutral'">{{ label(`rowStatus.${row.status}`) }}</UBadge>
						<div v-if="row.review_reason" class="mt-1 text-muted">{{ te(`affiliateCommission.reason.${row.review_reason}`) ? label(`reason.${row.review_reason}`) : label('reason.other') }}</div>
					</td>
				</tr>
			</tbody>
		</table>
	</div>
</template>

<script setup lang="ts">
import type { CommissionRow } from '~/repository/modules/affiliate/response/commission-report.resp';

const props = defineProps<{ rows: CommissionRow[]; hideAffiliate?: boolean }>();
const { label, timestamp, money } = useCommissionDisplay();
const { te } = useI18n();
const columns = computed(() => ['transaction', ...(props.hideAffiliate ? [] : ['affiliate']), 'categoryLabel', 'activityDate', 'eligibleNet', 'commission', 'status']);
</script>
