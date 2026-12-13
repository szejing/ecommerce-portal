<template>
	<UCard class="mx-auto w-full max-w-5xl">
		<template #header>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 class="font-semibold text-highlighted">{{ t('sponsor.title') }}</h2>
					<p class="text-sm text-muted">{{ t('sponsor.assignHelp') }}</p>
				</div>
				<UButton 
					v-if="!cancelled" 
					icon="i-lucide-plus" 
					:disabled="busy" 
					to="/events/sponsors/create"
					variant="outline"
				>
					{{ t('sponsor.new') }}
				</UButton>
			</div>
		</template>
		
		<UAlert 
			v-if="error" 
			color="error" 
			:title="t('eventManagement.detailFailed')"
			variant="solid"
		>
			<template #actions>
				<UButton variant="soft" @click="refresh()">
					{{ t('eventManagement.retry') }}
				</UButton>
			</template>
		</UAlert>
		
		<USkeleton v-else-if="status === 'pending'" class="h-32" />
		
		<template v-else>
			<div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
				<UInput 
					v-if="rows.length" 
					v-model="search" 
					icon="i-lucide-search" 
					class="w-full sm:max-w-sm" 
					:placeholder="t('sponsor.search')" 
				/>
				<div v-if="rows.length" class="text-sm text-muted">
					{{ t('sponsor.selectedCount', { count: selected.length }) }}
				</div>
			</div>
			
			<p v-if="!filtered.length" class="py-10 text-center text-sm text-muted">
				{{ t(search ? 'sponsor.noMatch' : 'sponsor.empty') }}
			</p>
			
			<div class="divide-y divide-default">
				<div 
					v-for="row in filtered" 
					:key="row.id" 
					class="flex items-center gap-4 py-4"
				>
					<UCheckbox 
						:model-value="selected.includes(row.id)" 
						:aria-label="row.name" 
						:disabled="busy || cancelled" 
						@update:model-value="selected = $event ? [...selected, row.id] : selected.filter(id => id !== row.id)" 
						class="shrink-0"
					/>
					
					<div class="flex min-w-0 flex-1 items-center gap-4">
						<ZImage 
							:src="row.image_url" 
							:width="80" 
							:height="50" 
							:alt="row.name" 
							class="shrink-0 rounded-md object-cover"
						/>
						
						<div class="min-w-0 flex-1">
							<p class="truncate font-medium">{{ row.name }}</p>
							<p v-if="row.website_url" class="truncate text-sm text-muted">
								{{ formatWebsiteUrl(row.website_url) }}
							</p>
							<p v-else-if="row.details" class="truncate text-sm text-muted">
								{{ truncateText(row.details, 60) }}
							</p>
						</div>
					</div>
					
					<template v-if="!cancelled">
						<UButton 
							icon="i-lucide-pencil" 
							variant="ghost" 
							color="neutral" 
							:aria-label="t('sponsor.edit') + ' ' + row.name" 
							:disabled="busy" 
							:to="`/events/sponsors/${encodeURIComponent(row.id)}`" 
							class="shrink-0"
						/>
					</template>
				</div>
			</div>
			
			<UAlert 
				v-if="failure" 
				color="error" 
				:title="failure" 
				variant="solid"
			/>
		</template>
		
		<template v-if="!cancelled && data && !error" #footer>
			<div class="flex items-center justify-between gap-2">
				<span class="text-sm text-muted">
					{{ t('sponsor.selectedCount', { count: selected.length }) }}
				</span>
				<UButton 
					:loading="busy" 
					:disabled="!changed" 
					@click="assign"
					variant="solid"
				>
					{{ t('sponsor.assign') }}
				</UButton>
			</div>
		</template>
	</UCard>
</template>

<script setup lang="ts">
import type { EventSponsor, MerchantEvent } from '~/utils/event-form';

const props = defineProps<{ event: MerchantEvent; cancelled?: boolean }>();
const emit = defineEmits<{ assigned: [sponsors: EventSponsor[]] }>();
const { t, failure, busy, run } = useEventBusy();
const toast = useToast();
const api = '/merchant/events/sponsors';
const { data, status, error, refresh } = await useFetch<{ sponsors: EventSponsor[] }>(api, { dedupe: 'defer' });
const rows = computed(() => data.value?.sponsors ?? []);
const search = ref('');
const filtered = computed(() => rows.value.filter(row => row.name.toLowerCase().includes(search.value.trim().toLowerCase())));
const assigned = computed(() => props.event.sponsors?.map(row => row.id) ?? []);
const selected = ref([...assigned.value]);
const changed = computed(() => selected.value.length !== assigned.value.length || assigned.value.some(id => !selected.value.includes(id)));

function assign() {
	return run(async () => {
		const result = await $fetch<{ sponsors: EventSponsor[] }>(`/merchant/events/${props.event.id}/sponsors`, {
			method: 'PUT', body: { sponsor_ids: selected.value },
		});
		emit('assigned', result.sponsors);
		toast.add({ title: t('sponsor.saved'), color: 'primary' });
	});
}

function formatWebsiteUrl(url: string | null): string {
	if (!url) return '';
	try {
		const parsed = new URL(url);
		return parsed.hostname.replace('www.', '');
	} catch {
		return url;
	}
}

function truncateText(text: string, maxLength: number): string {
	if (text.length <= maxLength) return text;
	return text.substring(0, maxLength) + '...';
}
</script>