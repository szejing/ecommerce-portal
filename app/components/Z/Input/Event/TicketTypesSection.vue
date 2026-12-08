<template>
	<UCard>
		<template #header>
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div class="flex min-w-0 items-start gap-3">
					<span class="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
						<UIcon name="i-lucide-ticket" class="size-5" aria-hidden="true" />
					</span>
					<div class="min-w-0">
						<h2 class="font-semibold text-highlighted">{{ t('eventManagement.ticketTypes') }}</h2>
						<p class="mt-1 text-sm text-muted">
							{{ t(persisted ? 'eventManagement.ticketTypesHelp' : 'eventManagement.ticketTypesCreateHelp') }}
						</p>
					</div>
				</div>
				<UButton v-if="!cancelled" type="button" color="success" icon="i-lucide-plus" class="min-h-11" @click="startCreate">
					{{ t('eventManagement.newTicketType') }}
				</UButton>
			</div>
		</template>

		<p v-if="!rows.length" class="rounded-lg border border-dashed border-default px-4 py-6 text-center text-sm text-muted">
			{{ t('eventManagement.noTicketTypes') }}
		</p>

		<ul v-else-if="rows.length" class="divide-y divide-default rounded-lg border border-default">
			<li v-for="row in rows" :key="row.id ?? row.key" class="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
				<div class="min-w-0 flex-1">
					<div class="flex flex-wrap items-center gap-2">
						<p class="min-w-0 break-words font-semibold text-highlighted">
							{{ row.name }}
						</p>
						<UBadge v-if="!row.is_active" variant="soft" color="neutral">{{ t('eventManagement.inactive') }}</UBadge>
					</div>
					<p class="mt-1 flex flex-wrap items-baseline text-sm tabular-nums">
						<span class="font-semibold text-highlighted">{{ t('eventManagement.regular') }} : {{ formatMoney(row.price, row.currency_code) }}</span>
						<template v-if="row.early_bird_price !== null">
							<span class="px-3 font-normal text-muted" aria-hidden="true">|</span>
							<span class="font-semibold text-primary">
								{{ t('eventManagement.earlyBirdLabel') }} : {{ formatMoney(row.early_bird_price, row.currency_code) }}
							</span>
						</template>
					</p>
					<div v-if="ticketDescriptionPlain(row.description)" class="ql-snow mt-2">
						<div class="ticket-description ql-editor text-sm text-default" v-html="row.description" />
					</div>
				</div>
				<div v-if="!cancelled" class="flex shrink-0 items-center gap-1">
					<UButton
						type="button"
						variant="ghost"
						color="primary"
						icon="i-lucide-pencil"
						class="min-h-11"
						:aria-label="t('eventManagement.editNamed', { name: row.name })"
						@click="startEdit(row)"
					/>
					<UButton
						v-if="!persisted && row.key"
						type="button"
						variant="ghost"
						color="error"
						icon="i-lucide-trash-2"
						class="min-h-11 opacity-40 transition-opacity hover:opacity-100 focus-visible:opacity-100"
						:aria-label="t('eventManagement.removeTicketType', { name: row.name })"
						@click="removeRow(row.key)"
					/>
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
