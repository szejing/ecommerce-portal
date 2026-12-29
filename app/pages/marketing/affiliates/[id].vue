<template>
	<ZPagePanel id="affiliate-detail" :title="pageTitle" back-to="/marketing/affiliates">
		<div v-if="loading && !current_affiliate" class="w-full animate-in fade-in duration-200 max-w-3xl space-y-3 lg:space-y-6">
			<div class="space-y-4">
				<USkeleton class="h-8 w-48" />
				<USkeleton class="h-4 w-full" />
				<USkeleton class="h-4 w-full" />
			</div>
		</div>

		<div v-else-if="current_affiliate" class="max-w-3xl space-y-3 lg:space-y-6">
			<UCard :ui="{ header: 'max-lg:p-3', body: 'max-lg:p-3' }">
				<template #header>
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h2 class="text-base font-semibold wrap-anywhere lg:text-lg text-neutral-900 dark:text-neutral-100">{{ t('nav.affiliates') }} - {{ current_affiliate.slug }}</h2>
						<UButton v-if="current_affiliate.id === id" :to="{ path: '/marketing/affiliates/commission-report', query: { affiliate_id: id } }" color="neutral" variant="outline" icon="i-lucide-chart-no-axes-combined" class="min-h-11">
							{{ t('affiliateCommission.title') }}
						</UButton>
					</div>
				</template>
				<dl class="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div>
						<dt class="text-sm font-medium text-neutral-500 dark:text-neutral-400">{{ t('affiliate.slug') }}</dt>
						<dd class="mt-1 text-sm wrap-anywhere text-neutral-900 dark:text-neutral-100">{{ current_affiliate.slug }}</dd>
					</div>
					<div>
						<dt class="text-sm font-medium text-neutral-500 dark:text-neutral-400">User ID</dt>
						<dd class="mt-1 text-sm wrap-anywhere text-neutral-900 dark:text-neutral-100">{{ current_affiliate.user_id }}</dd>
					</div>
					<div>
						<dt class="text-sm font-medium text-neutral-500 dark:text-neutral-400">{{ t('affiliate.tier') }}</dt>
						<dd class="mt-1 text-sm wrap-anywhere text-neutral-900 dark:text-neutral-100">{{ current_affiliate.tier?.name ?? '—' }}</dd>
					</div>
					<div>
						<dt class="text-sm font-medium text-neutral-500 dark:text-neutral-400">{{ t('affiliate.referrals') }}</dt>
						<dd class="mt-1 text-sm wrap-anywhere text-neutral-900 dark:text-neutral-100">{{ current_affiliate.total_referrals_count ?? 0 }}</dd>
					</div>
					<div>
						<dt class="text-sm font-medium text-neutral-500 dark:text-neutral-400">{{ t('affiliate.balance') }}</dt>
						<dd class="mt-1 text-sm wrap-anywhere text-neutral-900 dark:text-neutral-100">{{ current_affiliate.current_balance ?? 0 }}</dd>
					</div>
					<div>
						<dt class="text-sm font-medium text-neutral-500 dark:text-neutral-400">{{ t('affiliate.createdAt') }}</dt>
						<dd class="mt-1 text-sm wrap-anywhere text-neutral-900 dark:text-neutral-100">
							{{ current_affiliate.created_at ? new Date(current_affiliate.created_at).toLocaleString() : '—' }}
						</dd>
					</div>
				</dl>
			</UCard>
		</div>
		<div v-else class="text-sm text-neutral-600 dark:text-neutral-400">
			{{ t('pages.noAffiliatesFound') }}
		</div>
	</ZPagePanel>
</template>

<script lang="ts" setup>
import { useAffiliateStore } from '~/stores/Affiliate/Affiliate';

const route = useRoute();
const id = computed(() => String(route.params.id ?? ''));
const affiliateStore = useAffiliateStore();
const { loading, current_affiliate } = storeToRefs(affiliateStore);

const { t } = useI18n();
const pageTitle = computed(() => {
	if (!current_affiliate.value) return t('nav.affiliates');
	return current_affiliate.value.slug || t('nav.affiliates');
});

useHead({ title: () => pageTitle.value });

onMounted(async () => {
	if (id.value) {
		await affiliateStore.getAffiliateById(id.value);
	}
});
</script>
