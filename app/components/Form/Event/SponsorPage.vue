<template>
	<ZPagePanel :id="id ? 'event-sponsor-edit' : 'event-sponsor-create'" :title="title" back-to="/events/sponsors" grow>
		<div class="mobile-form-controls container mx-auto w-full min-w-0">
			<UAlert v-if="!allowed" color="error" :title="t('error.permissionRestricted')" />
			<ZListingError v-else-if="error" :message="t('eventManagement.detailFailed')" @retry="refresh()" />
			<USkeleton v-else-if="id && !sponsor" class="h-36 w-full" />
			<FormEventSponsorEditor v-else ref="editor" :key="id || 'create'" :inert="!canEdit" :sponsor="sponsor ?? undefined" @saved="onSaved" />
		</div>
		<template v-if="allowed && !error && (!id || sponsor)" #footer>
			<div class="flex justify-end gap-3 border-t border-default px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
				<UButton
					v-if="id && sponsor && canDelete"
					color="error"
					variant="ghost"
					icon="i-lucide-trash-2"
					:label="t('common.delete')"
					class="mr-auto min-h-11"
					:loading="deleting"
					:disabled="editor?.busy"
					@click="confirmRemove"
				/>
				<UButton to="/events/sponsors" color="neutral" variant="outline" class="min-h-11" :disabled="editor?.busy || deleting">
					{{ t('eventManagement.close') }}
				</UButton>
				<UButton
					v-if="canEdit"
					type="submit"
					form="sponsor-form"
					class="min-h-11 justify-center max-sm:flex-1"
					:loading="editor?.busy"
					:disabled="!editor?.canSave || deleting"
				>
					{{ t('sponsor.save') }}
				</UButton>
			</div>
		</template>
		<UModal v-if="allowed && id && sponsor" v-model:open="confirmingDelete" :dismissible="!deleting" :title="t('sponsor.delete')">
			<template #body>
				<div class="space-y-4">
					<p>{{ t('sponsor.confirm', { name: sponsor.name }) }}</p>
					<UAlert v-if="deleteError" class="mt-3" color="error" :title="deleteError" variant="solid" />
				</div>
			</template>
			<template #footer>
				<UButton variant="outline" color="neutral" :disabled="deleting" @click="confirmingDelete = false">
					{{ t('common.cancel') }}
				</UButton>
				<UButton color="error" :loading="deleting" @click="remove">
					{{ t('sponsor.delete') }}
				</UButton>
			</template>
		</UModal>
	</ZPagePanel>
</template>

<script setup lang="ts">
import type { EventSponsor } from '~/utils/event-form';

const props = defineProps<{ id?: string }>();
const { t, run, busy: deleting, failure: deleteError } = useEventBusy();
const { canEdit, canDelete } = useEventPermissions();
const allowed = useCanManageSponsors();
const requestFetch = useRequestFetch();
const toast = useToast();
const editor = ref<{ busy: boolean; canSave: boolean } | null>(null);
const confirmingDelete = ref(false);
const {
	data: sponsor,
	error,
	refresh,
} = await useAsyncData(
	() => `sponsor-editor-${props.id ?? 'create'}`,
	async () => (allowed.value && props.id ? requestFetch<EventSponsor>(`/merchant/events/sponsors/${encodeURIComponent(props.id)}`) : null),
	{ server: false, watch: [allowed] },
);
const title = computed(() => sponsor.value?.name || t(props.id ? 'sponsor.edit' : 'sponsor.new'));
useHead({ title });

async function onSaved() {
	clearNuxtData('sponsor-library');
	await navigateTo('/events/sponsors');
}

function confirmRemove() {
	deleteError.value = '';
	confirmingDelete.value = true;
}

function remove() {
	const sponsorId = props.id;
	if (!allowed.value || !sponsorId || !sponsor.value || editor.value?.busy) return;

	return run(async () => {
		await $fetch(`/merchant/events/sponsors/${encodeURIComponent(sponsorId)}`, { method: 'DELETE' });
		confirmingDelete.value = false;
		clearNuxtData(['sponsor-library', `sponsor-editor-${sponsorId}`]);
		toast.add({ title: t('sponsor.deleted'), color: 'primary' });
		await navigateTo('/events/sponsors');
	});
}
</script>
