<template>
	<ZPagePanel id="affiliate-commission-report" :title="t('affiliateCommission.title')" back-to="/marketing/affiliates">
		<AffiliateCommissionReport :key="initialAffiliate" :initial-affiliate="initialAffiliate" :can-edit="canEdit" :is-admin="isAdmin" />
	</ZPagePanel>
</template>

<script setup lang="ts">
import { UserRoles } from 'yeppi-common';
import { useAuthStore } from '~/stores/Auth/Auth';

const { t } = useI18n();
const route = useRoute();
const auth = useAuthStore();
const initialAffiliate = computed(() => {
	const id = route.query.affiliate_id;
	return typeof id === 'string' && /^[a-z0-9_-]+$/i.test(id) ? id : '';
});
const canEdit = computed(() => Boolean(auth.user && auth.canUseStaffPermission('marketing.affiliates.edit')));
const isAdmin = computed(() => [UserRoles.MERCHANT_ADMIN, UserRoles.SUPER_ADMIN].some(role => role === auth.user?.role));
useHead({ title: () => t('affiliateCommission.title') });
</script>
