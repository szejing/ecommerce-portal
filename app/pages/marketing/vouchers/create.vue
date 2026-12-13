<script lang="ts" setup>
const route = useRoute();
const type = Array.isArray(route.query.type) ? route.query.type[0] : route.query.type;
const authStore = useAuthStore();
const shopAllowed = authStore.canUseStaffPermission('marketing.shop_vouchers.view') && authStore.canUseStaffPermission('marketing.shop_vouchers.edit');
if ((!type && !shopAllowed) || (typeof type === 'string' && type.toLowerCase() === 'product')) {
	await navigateTo('/marketing/vouchers/product/create', { replace: true });
} else {
	await navigateTo('/marketing/vouchers/shop/create', { replace: true });
}
</script>

<template>
	<div />
</template>
