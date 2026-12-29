<template>
	<UCard>
		<template #header>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="font-semibold">{{ label('assignments') }}</h2>
				<UButton
					v-if="canEdit && loaded && !editing"
					data-testid="event-affiliate-add"
					icon="i-lucide-plus"
					:label="label('authorize')"
					@click="openEditor()"
				/>
			</div>
		</template>

		<UAlert v-if="loadError" color="error" :title="label('loadFailed')" role="alert">
			<template #actions><UButton variant="soft" @click="loadAssignments">{{ t('eventManagement.retry') }}</UButton></template>
		</UAlert>
		<USkeleton v-else-if="!loaded" class="h-12" />
		<template v-else>
			<p v-if="!assignments.length" class="text-sm text-muted">{{ label('noneAssigned') }}</p>
			<ul v-else class="divide-y divide-default">
				<li v-for="row in assignments" :key="row.affiliate_id" class="flex flex-wrap items-start justify-between gap-2 py-3">
					<div class="min-w-0">
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-medium wrap-anywhere">{{ row.slug }}</span>
							<UBadge :color="row.is_active ? 'success' : 'neutral'" variant="subtle">{{ label(row.is_active ? 'active' : 'inactive') }}</UBadge>
						</div>
						<p class="text-sm text-muted">{{ n(Number(row.rate) / 100, { style: 'percent', maximumFractionDigits: 4 }) }} · {{ label(row.scope) }}</p>
					</div>
					<div class="flex flex-wrap items-center gap-2">
						<UButton v-if="publicLink(row)" data-testid="event-affiliate-copy" variant="outline" color="neutral" icon="i-lucide-copy" @click="copyLink(row)">{{ label('copy') }}</UButton>
						<span v-else-if="row.is_active" class="text-sm text-muted">{{ label('linkUnavailable') }}</span>
						<UButton v-if="canEdit && !editing" data-testid="event-affiliate-edit" variant="ghost" icon="i-lucide-pencil" @click="openEditor(row)">{{ t('common.edit') }}</UButton>
					</div>
					<UInput v-if="manualLink?.id === row.affiliate_id" class="basis-full" readonly :model-value="manualLink.url" :aria-label="label('manualCopy')" @focus="selectLink" />
				</li>
			</ul>
		</template>

		<form v-if="canEdit && editing" data-testid="event-affiliate-editor" class="mt-4 space-y-3 border-t border-default pt-4" @submit.prevent="save">
			<h3 class="font-medium">{{ editing === 'new' ? label('authorize') : editing.slug }}</h3>
			<div class="flex flex-wrap items-end gap-3">
				<div v-if="editing === 'new'" class="flex flex-col gap-2">
					<UFormField :label="label('searchHint')">
						<UInput v-model="search" icon="i-lucide-search" :disabled="saving" @keydown.enter.prevent />
					</UFormField>
					<UFormField :label="label('affiliate')">
						<USelect v-model="affiliateId" data-testid="event-affiliate-select" value-key="id" label-key="slug" :items="options" :loading="optionsLoading" :disabled="optionsLoading || saving || !options.length" :placeholder="label('selectAffiliate')" />
					</UFormField>
					<div v-if="optionPage > 1 || optionTotal > PAGE_SIZE" class="flex gap-2">
						<UButton size="xs" variant="outline" color="neutral" :disabled="optionsLoading || saving || optionPage <= 1" :label="label('previousPage')" @click="loadOptions(optionPage - 1)" />
						<UButton size="xs" variant="outline" color="neutral" :disabled="optionsLoading || saving || optionPage * PAGE_SIZE >= optionTotal" :label="label('nextPage')" @click="loadOptions(optionPage + 1)" />
					</div>
				</div>
				<UFormField :label="label('rate')">
					<UInput :model-value="rate" data-testid="event-affiliate-rate" type="number" min="0" max="100" step="0.01" required :disabled="saving" @update:model-value="rate = String($event ?? '')" />
				</UFormField>
				<UFormField :label="label('scope')">
					<USelect v-model="scope" data-testid="event-affiliate-scope" :items="scopes" :disabled="saving" />
				</UFormField>
				<USwitch v-model="active" :label="label('active')" :disabled="saving" class="self-center" />
			</div>
			<UAlert v-if="optionsError" color="error" role="alert" :title="label('optionsFailed')">
				<template #actions><UButton variant="soft" @click="loadOptions()">{{ t('eventManagement.retry') }}</UButton></template>
			</UAlert>
			<UAlert v-if="saveError" color="error" role="alert" :title="saveError" />
			<div class="flex flex-wrap gap-2">
				<UButton type="submit" :loading="saving" :disabled="!affiliateId">{{ t('eventManagement.save') }}</UButton>
				<UButton variant="outline" color="neutral" :disabled="saving" @click="editing = null">{{ t('common.cancel') }}</UButton>
			</div>
		</form>
	</UCard>
	<FormEventAffiliateReport :event-id="eventId" :assignments="assignments" />
</template>

<script setup lang="ts">
import { APP_PLATFORM } from 'yeppi-common';
import { watchDebounced } from '@vueuse/core';
import type { EventAffiliateAssignment } from '~/repository/modules/affiliate/response/event-affiliate.resp';
import { platformStorefrontOrigin } from '~/utils/platform-shell';

const props = defineProps<{ eventId: string; merchantId?: string | null; published: boolean; canEdit: boolean }>();
const { $api } = useNuxtApp();
const { t, n } = useI18n();
const { platform } = usePlatformShell();
const toast = useToast();
const label = (key: string) => t(`eventManagement.affiliates.${key}`);
const assignments = ref<EventAffiliateAssignment[]>([]);
const loaded = ref(false);
const loadError = ref(false);
const editing = ref<EventAffiliateAssignment | 'new' | null>(null);
const saving = ref(false);
const saveError = ref('');
const affiliateId = ref<string>();
const rate = ref('');
const scope = ref<EventAffiliateAssignment['scope']>('tickets_only');
const active = ref(true);
const search = ref('');
const options = ref<{ id: string; slug: string }[]>([]);
const optionsLoading = ref(false);
const optionsError = ref(false);
const PAGE_SIZE = 20;
const optionPage = ref(1);
const optionTotal = ref(0);
const manualLink = ref<{ id: string; url: string }>();
const scopes = computed(() => (['tickets_only', 'tickets_and_addons'] as const).map(value => ({ value, label: label(value) })));
let optionRequest = 0;

async function loadAssignments() {
	loadError.value = false;
	try {
		assignments.value = (await $api.affiliate.getEventAssignments(props.eventId)).affiliates;
		loaded.value = true;
	} catch {
		loadError.value = true;
	}
}

async function loadOptions(page = 1) {
	if (!props.canEdit || editing.value !== 'new') return;
	const request = ++optionRequest;
	const query = search.value.trim();
	optionsLoading.value = true;
	optionsError.value = false;
	try {
		const result = await $api.affiliate.getMany({
			$top: PAGE_SIZE,
			$skip: (page - 1) * PAGE_SIZE,
			$count: true,
			$orderby: 'created_at desc',
			$filter: /^[a-z0-9_-]+$/i.test(query) ? `slug contains '${query}'` : undefined,
		});
		if (request === optionRequest) {
			const selected = options.value.find(row => row.id === affiliateId.value);
			const matching = result.data.filter(row => row.slug.toLowerCase().includes(query.toLowerCase()) && !assignments.value.some(assignment => assignment.affiliate_id === row.id));
			options.value = selected && !matching.some(row => row.id === selected.id) ? [selected, ...matching] : matching;
			optionPage.value = page;
			optionTotal.value = result['@odata.count'] ?? 0;
		}
	} catch {
		if (request === optionRequest) optionsError.value = true;
	} finally {
		if (request === optionRequest) optionsLoading.value = false;
	}
}

function openEditor(row?: EventAffiliateAssignment) {
	optionRequest++;
	editing.value = row ?? 'new';
	affiliateId.value = row?.affiliate_id;
	rate.value = row ? String(row.rate) : '';
	scope.value = row?.scope ?? 'tickets_only';
	active.value = row?.is_active ?? true;
	saveError.value = '';
	optionsError.value = false;
	options.value = [];
	optionPage.value = 1;
	optionTotal.value = 0;
	search.value = '';
	if (!row) void loadOptions();
}

async function save() {
	if (!props.canEdit || !editing.value || !affiliateId.value || saving.value) return;
	const numericRate = Number(rate.value);
	if (rate.value === '' || !Number.isFinite(numericRate) || numericRate < 0 || numericRate > 100) {
		saveError.value = label('invalidRate');
		return;
	}
	saving.value = true;
	saveError.value = '';
	try {
		const saved = await $api.affiliate.saveEventAssignment(props.eventId, affiliateId.value, {
			rate: numericRate, scope: scope.value, is_active: active.value,
		});
		if (assignments.value.some(row => row.affiliate_id === saved.affiliate_id)) {
			assignments.value = assignments.value.map(row => row.affiliate_id === saved.affiliate_id ? saved : row);
		} else {
			assignments.value = [...assignments.value, saved];
		}
		manualLink.value = undefined;
		editing.value = null;
		toast.add({ title: label('saved'), color: 'primary' });
	} catch (error) {
		saveError.value = (error as { message?: string })?.message || label('saveFailed');
	} finally {
		saving.value = false;
	}
}

function publicLink(row: EventAffiliateAssignment) {
	// Only the Wemotoo storefront serves the public native events route.
	if (platform.value !== APP_PLATFORM.WEMOTOO || !props.merchantId?.trim() || !props.eventId || !row.slug?.trim() || !row.is_active || !props.published) return;
	const url = new URL(`/events/native/${encodeURIComponent(props.eventId)}`, platformStorefrontOrigin(platform.value));
	url.search = new URLSearchParams({ merchant_id: props.merchantId, ref: row.slug }).toString();
	return url.href;
}

async function copyLink(row: EventAffiliateAssignment) {
	const url = publicLink(row);
	if (!url) return;
	try {
		await navigator.clipboard.writeText(url);
		toast.add({ title: label('copied'), color: 'primary' });
	} catch {
		manualLink.value = { id: row.affiliate_id, url };
		toast.add({ title: label('manualCopy'), color: 'warning' });
	}
}

function selectLink(event: FocusEvent) {
	(event.target as HTMLInputElement).select();
}

watchDebounced(search, () => loadOptions(), { debounce: 250 });
onMounted(loadAssignments);
</script>
