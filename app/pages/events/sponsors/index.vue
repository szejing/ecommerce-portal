<template>
	<ZPagePanel id="event-sponsors" :title="t('sponsor.title')" inline-mobile-actions>
		<template v-if="allowed && canEdit" #navbar-right>
			<ZCreateButton class="hidden lg:flex" :label="t('common.create')" to="/events/sponsors/create" />
			<UButton color="success" class="min-h-11 lg:hidden" :label="t('sponsor.new')" to="/events/sponsors/create" />
		</template>
		<template v-if="allowed" #toolbar>
			<div class="flex w-full min-w-0 items-end gap-2">
				<div class="min-w-0 flex-1 space-y-1.5">
					<p class="text-xs font-medium text-muted max-lg:sr-only">
						{{ t('components.filter.searchLabel') }}
					</p>
					<ZFilterSearchInput v-model="draft" :placeholder="t('sponsor.search')" @input="applySearch" @search="applySearch" @clear="clearSearch" />
				</div>
				<UButton color="neutral" variant="outline" :label="t('components.filter.clear')" class="hidden lg:inline-flex" @click="clearSearch" />
				<UButton icon="i-lucide-search" :label="t('components.filter.search')" class="hidden lg:inline-flex" @click="applySearch" />
			</div>
		</template>

		<UAlert v-if="!allowed" color="error" :title="t('error.permissionRestricted')" />
		<div v-else class="flex min-w-0 flex-col gap-3 lg:gap-6">
			<ZTableToolbar v-model="pageSize" :page-size-options="options_page_size" :page="page" :total="error ? undefined : filtered.length" :loading="loading" />
			<ZListingError v-if="error" :message="t('eventManagement.detailFailed')" @retry="refresh()" />
			<template v-else>
				<UCard :ui="{ body: 'p-0 sm:p-0' }">
					<UTable :data="rows" :columns="columns" :loading="loading" @select="(_event, row) => edit(row.original)">
						<template #name-cell="{ row }">
							<div class="flex min-w-0 items-center gap-3">
								<ZImage :src="row.original.image_url" :width="48" :height="32" class="rounded-md object-cover" />
								<UButton
									variant="link"
									color="neutral"
									class="min-h-11 min-w-0 whitespace-normal wrap-anywhere p-0 text-start font-medium text-highlighted"
									:to="`/events/sponsors/${encodeURIComponent(row.original.id)}`"
									@click.stop
								>
									{{ row.original.name }}
								</UButton>
							</div>
						</template>
						<template #website_url-cell="{ row }">
							<ULink
								v-if="row.original.website_url"
								raw
								external
								:to="row.original.website_url"
								target="_blank"
								class="inline-block max-w-full truncate text-primary underline-offset-2 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
								@click.stop
							>
								{{ formatWebsiteUrl(row.original.website_url) }}
							</ULink>
							<span v-else class="text-muted">{{ t('common.notSet') }}</span>
						</template>
						<template #empty>
							<ZLoading v-if="loading" />
							<div v-else class="flex flex-col items-center justify-center gap-3 py-12">
								<UIcon name="i-lucide-handshake" class="size-12 text-muted" />
								<p class="text-sm text-muted">{{ t(query ? 'sponsor.noMatch' : 'sponsor.empty') }}</p>
								<p class="text-xs text-dimmed">{{ t(query ? 'pages.tryAdjustingFilters' : 'sponsor.libraryHelp') }}</p>
							</div>
						</template>
					</UTable>
				</UCard>
				<div v-if="filtered.length" class="section-pagination">
					<ZPagination v-model:page="page" :items-per-page="pageSize" :total="filtered.length" :disabled="loading" />
				</div>
			</template>
		</div>
	</ZPagePanel>
</template>

<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui';
import type { EventSponsor } from '~/utils/event-form';
import { options_page_size } from '~/utils/options';

const { t } = useI18n();
const { canEdit } = useEventPermissions();
const allowed = useCanManageSponsors();
useHead({ title: () => t('sponsor.title') });

const api = '/merchant/events/sponsors';
const { data, error, status, refresh } = await useAsyncData(
	'sponsor-library',
	async () => {
		if (!allowed.value) return [];
		return (await $fetch<{ sponsors: EventSponsor[] }>(api)).sponsors;
	},
	{ server: false, watch: [allowed], default: () => [] },
);
const loading = computed(() => status.value === 'idle' || status.value === 'pending');
const draft = ref('');
const query = ref('');
const page = ref(1);
const pageSize = ref(15);
const filtered = computed(() => data.value.filter((row) => row.name.toLocaleLowerCase().includes(query.value)));
const rows = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));
const columns = computed<TableColumn<EventSponsor>[]>(() => [
	{ accessorKey: 'name', header: t('sponsor.name') },
	{ accessorKey: 'website_url', header: t('sponsor.website'), meta: { class: { th: 'hidden sm:table-cell', td: 'hidden sm:table-cell max-w-64 truncate' } } },
]);

watch(pageSize, () => {
	page.value = 1;
});
watch(filtered, (items) => {
	page.value = Math.min(page.value, Math.max(1, Math.ceil(items.length / pageSize.value)));
});

function applySearch() {
	query.value = draft.value.trim().toLocaleLowerCase();
	page.value = 1;
}

function clearSearch() {
	draft.value = '';
	applySearch();
}

function edit(row: EventSponsor) {
	return navigateTo(`/events/sponsors/${encodeURIComponent(row.id)}`);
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
</script>
