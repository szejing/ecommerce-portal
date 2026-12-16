<template>
	<ZPagePanel
		id="event-detail"
		:title="data?.name || t('eventManagement.title')"
		back-to="/events"
		grow
		class="*:data-[slot=body]:p-2 lg:*:data-[slot=body]:p-3"
	>
		<template v-if="data" #title-trailing>
			<UBadge
				variant="solid"
				:color="cancelled ? 'error' : data.status === EventStatus.PUBLISHED ? 'success' : 'warning'"
				:icon="cancelled ? 'i-lucide-circle-x' : data.status === EventStatus.PUBLISHED ? 'i-lucide-circle-check' : 'i-lucide-pencil'"
				class="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap lg:ms-1.5 lg:text-sm"
			>
				{{ t(`eventManagement.status.${data.status}`) }}
			</UBadge>
		</template>
		<template #navbar-right>
			<div v-if="data" class="flex flex-wrap gap-2">
				<UButton v-if="canManageMoney" variant="outline" icon="i-lucide-mail" @click="updateRef?.openEmail()">
					{{ t('eventManagement.email.title') }}
				</UButton>
				<UButton
					v-if="canEdit && data.status === EventStatus.DRAFT"
					:disabled="!data.ticket_types.some((row) => row.is_active)"
					:loading="updateRef?.busy"
					@click="updateRef?.publish()"
				>
					{{ t('eventManagement.publish') }}
				</UButton>
				<UButton v-if="canDelete && !cancelled" color="error" variant="soft" @click="updateRef?.openCancel()">{{ t('eventManagement.cancel') }}</UButton>
			</div>
		</template>
		<UAlert v-if="fetchError" color="error" :title="t('eventManagement.detailFailed')">
			<template #actions>
				<UButton variant="soft" @click="refresh()">{{ t('eventManagement.retry') }}</UButton>
			</template>
		</UAlert>
		<FormEventUpdate v-else ref="updateRef" v-model:preview-open="previewOpen" v-model:active-tab="activeTab" :event-id="eventId" />
		<template v-if="canEdit && !fetchError && data && !cancelled && activeTab === 'details'" #footer>
			<div class="flex flex-wrap justify-end gap-2 border-t border-default px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
				<UButton to="/events" color="neutral" variant="outline" class="min-h-11">{{ t('eventManagement.close') }}</UButton>
				<UButton
					icon="i-lucide-eye"
					color="neutral"
					variant="outline"
					class="min-h-11 justify-center"
					:aria-label="t('eventManagement.storefrontPreview')"
					@click="previewOpen = true"
				>
					<span class="hidden sm:inline">{{ t('eventManagement.storefrontPreview') }}</span>
					<span class="sm:hidden">{{ t('eventManagement.preview') }}</span>
				</UButton>
				<UButton :loading="updateRef?.busy" icon="i-lucide-check" class="min-h-11 justify-center max-sm:flex-1" @click="updateRef?.submit()">
					{{ t('eventManagement.save') }}
				</UButton>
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
const previewOpen = ref(false);
const requestFetch = useRequestFetch();
const { data, error: fetchError, refresh } = await useAsyncData(`event-${eventId}`, () => requestFetch<MerchantEvent>(`/merchant/events/${eventId}`));
const { canEdit, canDelete, full: canManageMoney } = useEventPermissions();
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
