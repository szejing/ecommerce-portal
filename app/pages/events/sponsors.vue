<template>
	<ZPagePanel id="event-sponsors" :title="t('sponsor.title')" back-to="/events" grow>
		<FormEventSponsors v-if="allowed" />
		<UAlert v-else color="error" :title="t('error.permissionRestricted')" />
	</ZPagePanel>
</template>

<script setup lang="ts">
const { t } = useI18n();
const allowed = useCanManageSponsors();
useHead({ title: () => t('sponsor.title') });
</script>
