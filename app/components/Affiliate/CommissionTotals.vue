<template>
	<p class="text-sm text-muted">{{ label('currencyTotals') }} · {{ t('affiliateCommission.transactionCount', { count: n(transactionCount) }) }}</p>
	<div v-if="summary.length" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
		<div v-for="item in summary" :key="item.currency_code" class="rounded-lg border border-default p-3 text-sm">
			<p class="font-semibold">{{ item.currency_code }} · {{ t('affiliateCommission.transactionCount', { count: n(item.transaction_count) }) }}</p>
			<dl class="mt-2 space-y-1">
				<div class="flex flex-wrap justify-between gap-x-3"><dt>{{ label('eligibleNet') }}</dt><dd>{{ money(item.eligible_net_sales, item.currency_code) }}</dd></div>
				<div class="flex flex-wrap justify-between gap-x-3"><dt>{{ label('commission') }}</dt><dd>{{ money(item.commission, item.currency_code) }}</dd></div>
			</dl>
			<p v-if="item.unknown_sales_count" class="mt-2 text-muted">{{ t('affiliateCommission.unknownSales', { count: n(item.unknown_sales_count) }) }}</p>
		</div>
	</div>
</template>

<script setup lang="ts">
import type { CommissionSummary } from '~/repository/modules/affiliate/response/commission-report.resp';

defineProps<{ summary: CommissionSummary[]; transactionCount: number }>();
const { t } = useI18n();
const { label, money, n } = useCommissionDisplay();
</script>
