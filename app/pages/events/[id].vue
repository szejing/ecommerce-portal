<template>
	<FormEventDetailPage :key="eventId" />
</template>

<script setup lang="ts">
const route = useRoute();
const eventId = computed(() => String(route.params.id));
</script>
