<template>
	<UCard class="@container">
		<template #header>
			<div class="flex flex-col gap-3 @xl:flex-row @xl:items-start">
				<div class="flex min-w-0 flex-1 items-start gap-3">
					<span class="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
						<UIcon name="i-lucide-ticket" class="size-5" aria-hidden="true" />
					</span>
					<div class="min-w-0">
						<div class="flex items-center gap-2">
							<h2 class="font-semibold text-highlighted">{{ t('eventManagement.ticketTypes') }}</h2>
							<UBadge v-if="rows.length" color="neutral" variant="subtle" size="sm" class="rounded-full">{{ rows.length }}</UBadge>
						</div>
						<p v-if="!cancelled" class="mt-1 text-sm text-muted">
							{{ t(persisted ? 'eventManagement.ticketTypesHelp' : 'eventManagement.ticketTypesCreateHelp') }}
						</p>
					</div>
				</div>
				<UButton v-if="!cancelled" type="button" color="success" icon="i-lucide-plus" class="min-h-11 shrink-0 justify-center" @click="startCreate">
					{{ t('eventManagement.addTicket') }}
				</UButton>
			</div>
		</template>

		<UEmpty v-if="!rows.length" icon="i-lucide-ticket-plus" variant="subtle" :description="t('eventManagement.noTicketTypes')" />

		<ul v-else class="divide-y divide-default">
			<li
				v-for="row in rows"
				:key="row.id ?? row.key"
				class="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 py-4 first:pt-0 last:pb-0 @2xl:grid-cols-[minmax(0,1fr)_auto_auto] @2xl:gap-x-6"
			>
				<div class="flex min-w-0 flex-wrap items-center gap-2">
					<h3 class="min-w-0 font-semibold text-highlighted wrap-anywhere">{{ row.name }}</h3>
					<UBadge v-if="!row.is_active" variant="soft" color="neutral">{{ t('eventManagement.inactive') }}</UBadge>
				</div>
				<dl class="col-span-full flex flex-wrap gap-2 tabular-nums @2xl:col-span-1 @2xl:justify-end @2xl:text-right">
					<div class="min-w-32 flex-1 rounded-lg bg-slate-100 px-3 py-2 @2xl:flex-none dark:bg-slate-800">
						<dt class="text-sm text-toned">{{ t('eventManagement.regular') }}</dt>
						<dd class="mt-0.5 font-semibold text-highlighted">{{ formatMoney(row.price, row.currency_code) }}</dd>
					</div>
					<div
						v-if="hasEarlyBird"
						class="min-w-32 flex-1 rounded-lg px-3 py-2 @2xl:flex-none"
						:class="row.early_bird_price === null ? 'text-muted' : 'bg-amber-50 text-amber-900 dark:bg-amber-400/10 dark:text-amber-200'"
					>
						<dt class="flex items-center gap-1 text-sm @2xl:justify-end">
							<UIcon name="i-lucide-alarm-clock" class="size-4" aria-hidden="true" />
							{{ t('eventManagement.earlyBirdLabel') }}
						</dt>
						<dd class="mt-0.5 font-semibold">
							{{ row.early_bird_price === null ? '—' : formatMoney(row.early_bird_price, row.currency_code) }}
						</dd>
					</div>
				</dl>
				<div v-if="!cancelled" class="col-start-2 row-start-1 flex items-center gap-2 @2xl:col-start-3">
					<UTooltip :text="t('eventManagement.editNamed', { name: row.name })">
						<UButton
							type="button"
							variant="ghost"
							size="xs"
							color="neutral"
							icon="i-lucide-pencil"
							:label="t('eventManagement.edit')"
							class="min-h-8"
							:aria-label="t('eventManagement.editNamed', { name: row.name })"
							@click="startEdit(row)"
						/>
					</UTooltip>
					<UTooltip v-if="!persisted && row.key" :text="t('eventManagement.removeTicketType', { name: row.name })">
						<UButton
							type="button"
							variant="ghost"
							color="error"
							icon="i-lucide-trash-2"
							class="size-11 justify-center opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100"
							:aria-label="t('eventManagement.removeTicketType', { name: row.name })"
							@click="removeRow(row.key)"
						/>
					</UTooltip>
				</div>
				<div v-if="showDescription(row)" class="ql-snow col-span-full min-w-0 text-muted">
					<div class="ticket-description ql-editor text-sm" v-html="row.description" />
				</div>
			</li>
		</ul>
	</UCard>
</template>

<script setup lang="ts">
import '@vueup/vue-quill/dist/vue-quill.snow.css';
import { LazyZModalEventTicketType } from '#components';
import type { EventTicketTypeSave } from '~/components/Z/Modal/Event/TicketType.vue';
import { ticketDescriptionPlain, type EventTicketTypeInput } from '~/utils/event-form';

type TicketTypeRow = EventTicketTypeInput & { id?: string; key?: string };

const props = withDefaults(
	defineProps<{
		rows: TicketTypeRow[];
		cancelled?: boolean;
		persisted?: boolean;
		save: (payload: EventTicketTypeSave) => Promise<string>;
	}>(),
	{ cancelled: false, persisted: false },
);

const emit = defineEmits<{
	remove: [key: string];
}>();

const editorOpen = defineModel<boolean>('editorOpen', { default: false });
const overlay = useOverlay();
const { t } = useI18n();

const hasEarlyBird = computed(() => props.rows.some((row) => row.early_bird_price !== null));

function showDescription(row: TicketTypeRow) {
	const description = ticketDescriptionPlain(row.description);
	return description && (description !== row.name.trim() || /<a\b/i.test(row.description ?? ''));
}

function formatMoney(value: number, currency: string) {
	try {
		return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value);
	} catch {
		return `${currency} ${value}`;
	}
}

async function openEditor(row?: TicketTypeRow) {
	if (editorOpen.value) return;
	const modal = overlay.create(LazyZModalEventTicketType, {
		destroyOnClose: true,
		props: {
			ticket: row ?? null,
			cancelled: props.cancelled,
			save: props.save,
		},
	});
	editorOpen.value = true;
	try {
		await modal.open();
	} finally {
		editorOpen.value = false;
	}
}

function startCreate() {
	void openEditor();
}

function startEdit(row: TicketTypeRow) {
	void openEditor(row);
}

function removeRow(key: string) {
	emit('remove', key);
}
</script>

<style scoped>
/* Match the Quill editor surface without its editing chrome, and keep the full HTML. */
.ticket-description.ql-editor {
	height: auto;
	min-height: 0;
	overflow: visible;
	padding: 0;
	font-family: inherit;
	font-size: 0.875rem;
	line-height: 1.5;
	color: inherit;
	background: transparent;
	overflow-wrap: anywhere;
}

.ticket-description.ql-editor > :deep(*) {
	cursor: auto;
}

.ticket-description.ql-editor :deep(a) {
	color: var(--ui-primary);
}

/* Descriptions saved as normal lists have no Quill data-list markers. */
.ticket-description.ql-editor :deep(ul) {
	list-style: disc;
	padding-left: 1.25rem;
}

.ticket-description.ql-editor :deep(ol:not(:has(> li[data-list]))) {
	list-style: decimal;
	padding-left: 1.25rem;
}

.ticket-description.ql-editor :deep(li:not([data-list])) {
	list-style: inherit;
	padding-left: 0;
	position: static;
}
</style>
