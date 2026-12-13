<script lang="ts" setup>
const authStore = useAuthStore();
const path = authStore.canUseStaffPermission('marketing.shop_vouchers.view') ? '/marketing/vouchers/shop' : '/marketing/vouchers/product';
await navigateTo(path, { replace: true });
</script>

<template>
	<div />
</template>
