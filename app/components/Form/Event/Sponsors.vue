<template>
	<UCard class="mx-auto w-full max-w-5xl">
		<template #header>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 class="font-semibold text-highlighted">{{ t('sponsor.title') }}</h2>
					<p class="text-sm text-muted">{{ t(event ? 'sponsor.assignHelp' : 'sponsor.libraryHelp') }}</p>
				</div>
				<UButton v-if="!cancelled" icon="i-lucide-plus" :disabled="busy" @click="edit()">{{ t('sponsor.new') }}</UButton>
			</div>
		</template>
		<UAlert v-if="error" color="error" :title="t('eventManagement.detailFailed')">
			<template #actions><UButton variant="soft" @click="refresh()">{{ t('eventManagement.retry') }}</UButton></template>
		</UAlert>
		<USkeleton v-else-if="status === 'pending'" class="h-32" />
		<template v-else>
			<UInput v-if="rows.length" v-model="search" icon="i-lucide-search" class="mb-4 w-full sm:max-w-sm" :placeholder="t('sponsor.search')" />
			<p v-if="!filtered.length" class="py-10 text-center text-sm text-muted">{{ t(search ? 'sponsor.noMatch' : 'sponsor.empty') }}</p>
			<div class="divide-y divide-default">
				<div v-for="row in filtered" :key="row.id" class="flex items-center gap-3 py-3">
					<UCheckbox v-if="event" :model-value="selected.includes(row.id)" :aria-label="row.name" :disabled="busy || cancelled" @update:model-value="selected = $event ? [...selected, row.id] : selected.filter(id => id !== row.id)" />
					<ZImage :src="row.image_url" :width="72" :height="48" :alt="row.name" />
					<div class="min-w-0 flex-1">
						<p class="truncate font-medium">{{ row.name }}</p>
						<p class="truncate text-sm text-muted">{{ row.website_url || row.details }}</p>
					</div>
					<template v-if="!cancelled">
						<UButton icon="i-lucide-pencil" variant="ghost" color="neutral" :aria-label="t('sponsor.edit') + ' ' + row.name" :disabled="busy" @click="edit(row)" />
						<UButton v-if="!event" icon="i-lucide-trash-2" variant="ghost" color="error" :aria-label="t('sponsor.delete') + ' ' + row.name" @click="failure = ''; removing = row" />
					</template>
				</div>
			</div>
			<UAlert v-if="failure && !removing" color="error" :title="failure" />
		</template>
		<template v-if="event && !cancelled && data && !error" #footer>
			<div class="flex items-center justify-between gap-2">
				<span class="text-sm text-muted">{{ t('sponsor.selected', { count: selected.length }) }}</span>
				<UButton :loading="busy" :disabled="!changed" @click="assign">{{ t('sponsor.assign') }}</UButton>
			</div>
		</template>
	</UCard>
	<FormEventSponsorEditor v-if="editing" :sponsor="editing.row" @close="editing = null" @saved="saved" />
	<UModal :open="!!removing" :dismissible="!busy" :title="t('sponsor.delete')" @update:open="!$event && (removing = null)">
		<template #body>
			<p>{{ t('sponsor.confirm', { name: removing?.name }) }}</p>
			<UAlert v-if="failure" color="error" :title="failure" />
		</template>
		<template #footer>
			<UButton variant="outline" color="neutral" :disabled="busy" @click="removing = null">{{ t('eventManagement.close') }}</UButton>
			<UButton color="error" :loading="busy" @click="remove">{{ t('sponsor.delete') }}</UButton>
		</template>
	</UModal>
</template>

<script setup lang="ts">
import type { EventSponsor, MerchantEvent } from '~/utils/event-form';

const props = defineProps<{ event?: MerchantEvent; cancelled?: boolean }>();
const emit = defineEmits<{ assigned: [sponsors: EventSponsor[]] }>();
const { t, failure, busy, run } = useEventBusy();
const toast = useToast();
const api = '/merchant/events/sponsors';
const { data, status, error, refresh } = await useFetch<{ sponsors: EventSponsor[] }>(api, { dedupe: 'defer' });
const rows = computed(() => data.value?.sponsors ?? []);
const search = ref('');
const filtered = computed(() => rows.value.filter(row => row.name.toLowerCase().includes(search.value.trim().toLowerCase())));
const editing = ref<{ row?: EventSponsor } | null>(null);
const removing = ref<EventSponsor | null>(null);
const assigned = computed(() => props.event?.sponsors?.map(row => row.id) ?? []);
const selected = ref([...assigned.value]);
const changed = computed(() => selected.value.length !== assigned.value.length || assigned.value.some(id => !selected.value.includes(id)));

function edit(row?: EventSponsor) {
	failure.value = '';
	editing.value = { row };
}

async function saved(row: EventSponsor) {
	if (props.event && !editing.value?.row) selected.value.push(row.id);
	editing.value = null;
	search.value = '';
	await refresh();
}

function assign() {
	return run(async () => {
		if (!props.event) return;
		const result = await $fetch<{ sponsors: EventSponsor[] }>(`/merchant/events/${props.event.id}/sponsors`, {
			method: 'PUT', body: { sponsor_ids: selected.value },
		});
		emit('assigned', result.sponsors);
		toast.add({ title: t('sponsor.saved'), color: 'primary' });
	});
}

function remove() {
	return run(async () => {
		if (!removing.value) return;
		await $fetch(`${api}/${removing.value.id}`, { method: 'DELETE' });
		removing.value = null;
		toast.add({ title: t('sponsor.deleted'), color: 'primary' });
		await refresh();
	});
}
</script>
