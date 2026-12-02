<template>
	<ZPagePanel id="event-detail" :title="data?.name || t('eventManagement.title')" back-to="/events" grow>
		<template #navbar-right>
			<div v-if="data" class="flex flex-wrap gap-2">
				<UButton v-if="canManageMoney" variant="outline" icon="i-lucide-mail" @click="updateRef?.openEmail()">{{ t('eventManagement.email.title') }}</UButton>
				<UButton v-if="data.status === EventStatus.DRAFT" :disabled="!data.ticket_types.some(row => row.is_active)" :loading="updateRef?.busy" @click="updateRef?.publish()">{{ t('eventManagement.publish') }}</UButton>
				<UButton v-if="!cancelled" color="error" variant="soft" @click="updateRef?.openCancel()">{{ t('eventManagement.cancel') }}</UButton>
			</div>
		</template>
		<UAlert v-if="fetchError" color="error" :title="t('eventManagement.detailFailed')">
			<template #actions><UButton variant="soft" @click="refresh()">{{ t('eventManagement.retry') }}</UButton></template>
		</UAlert>
		<FormEventUpdate v-else ref="updateRef" v-model:active-tab="activeTab" :event-id="eventId" />
		<template v-if="!fetchError && data && !cancelled && activeTab === 'details'" #footer>
			<div class="flex justify-end gap-3 border-t border-default px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
				<UButton to="/events" color="neutral" variant="outline" class="min-h-11">{{ t('eventManagement.close') }}</UButton>
				<UButton :loading="updateRef?.busy" icon="i-lucide-check" class="min-h-11 justify-center max-sm:flex-1" @click="updateRef?.submit()">{{ t('eventManagement.save') }}</UButton>
			</div>
		</template>
	</ZPagePanel>
</template>

<script setup lang="ts">
import { EventStatus } from 'yeppi-common';
import type { MerchantEvent } from '~/utils/event-form';

const route = useRoute();
const eventId = String(route.params.id);
const { t } = useI18n();
const requestFetch = useRequestFetch();
const { data, error: fetchError, refresh } = await useAsyncData(`event-${eventId}`, () => requestFetch<MerchantEvent>(`/merchant/events/${eventId}`));
const canManageMoney = useCanManageEventMoney();
const cancelled = computed(() => data.value?.status === EventStatus.CANCELLED);
const activeTab = ref('details');
const updateRef = ref<{
	submit: () => void;
	busy: boolean;
	publish: () => void;
	openEmail: () => void;
	openCancel: () => void;
} | null>(null);

useHead({ title: () => data.value?.name || t('eventManagement.title') });
</script>
