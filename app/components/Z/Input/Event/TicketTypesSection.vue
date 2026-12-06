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
						<p class="mt-1 text-sm text-muted">{{ t(persisted ? 'eventManagement.ticketTypesHelp' : 'eventManagement.ticketTypesCreateHelp') }}</p>
					</div>
				</div>
				<UButton
					v-if="!cancelled"
					type="button"
					icon="i-lucide-plus"
					class="min-h-11"
					:disabled="editorOpen"
					@click="startCreate"
				>
					{{ t('eventManagement.newTicketType') }}
				</UButton>
			</div>
		</template>

		<p v-if="!rows.length && !editorOpen" class="rounded-lg border border-dashed border-default px-4 py-6 text-center text-sm text-muted">
			{{ t('eventManagement.noTicketTypes') }}
		</p>

		<ul v-else-if="rows.length" class="divide-y divide-default rounded-lg border border-default">
			<li v-for="row in rows" :key="row.id ?? row.key" class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
				<div class="min-w-0">
					<p class="break-words font-medium text-highlighted">
						{{ row.name }}
						<UBadge v-if="!row.is_active" variant="soft" color="neutral">{{ t('eventManagement.inactive') }}</UBadge>
					</p>
					<p class="text-sm text-muted tabular-nums">
						{{ formatMoney(row.price, row.currency_code) }}
						<span v-if="row.early_bird_price !== null"> · {{ t('eventManagement.earlyBird', { price: formatMoney(row.early_bird_price, row.currency_code) }) }}</span>
					</p>
				</div>
				<div v-if="!cancelled" class="flex items-center gap-1">
					<UButton
						type="button"
						variant="ghost"
						class="min-h-11"
						:aria-label="t('eventManagement.editNamed', { name: row.name })"
						@click="startEdit(row)"
					>
						{{ t('eventManagement.edit') }}
					</UButton>
					<UButton
						v-if="!persisted && row.key"
						type="button"
						variant="ghost"
						color="error"
						icon="i-lucide-trash-2"
						class="min-h-11"
						:aria-label="t('eventManagement.removeTicketType', { name: row.name })"
						@click="removeRow(row.key)"
					/>
				</div>
			</li>
		</ul>

		<div v-if="editorOpen" class="mt-6 space-y-4 border-t border-default pt-6" @keydown.enter.prevent="commit">
			<h3 class="text-sm font-semibold text-highlighted">{{ editingId || editingKey ? t('eventManagement.editTicketType') : t('eventManagement.newTicketType') }}</h3>
			<UAlert v-if="failure" color="error" :title="failure" role="alert" />
			<UFormField :label="t('eventManagement.ticketName')" name="name" required :error="fieldError('name')">
				<UInput id="event-ticket-type-name" v-model="draft.name" class="w-full" maxlength="200" required />
			</UFormField>
			<div class="grid gap-4 sm:grid-cols-2">
				<UFormField :label="t('eventManagement.currency')" name="currency_code" required :error="fieldError('currency_code')">
					<UInput :model-value="draft.currency_code" class="w-full" maxlength="3" required @update:model-value="draft.currency_code = String($event ?? '').toUpperCase()" />
				</UFormField>
				<UFormField :label="t('eventManagement.price')" name="price" required :error="fieldError('price')">
					<UInput v-model.number="draft.price" class="w-full" type="number" min="0" step="0.01" required />
				</UFormField>
				<UFormField :label="t('eventManagement.earlyPrice')" name="early_bird_price" :error="fieldError('early_bird_price')">
					<UInput
						:model-value="draft.early_bird_price?.toString() ?? ''"
						class="w-full"
						type="number"
						min="0"
						step="0.01"
						@update:model-value="draft.early_bird_price = $event === '' || $event == null ? null : Number($event)"
					/>
				</UFormField>
			</div>
			<UCheckbox v-model="draft.is_active" :label="t('eventManagement.available')" />
			<div class="flex flex-wrap justify-end gap-2">
				<UButton type="button" variant="ghost" class="min-h-11" @click="closeEditor">{{ t('eventManagement.close') }}</UButton>
				<UButton type="button" class="min-h-11" :loading="busy" @click="commit">{{ t('eventManagement.saveType') }}</UButton>
			</div>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import {
	blankEventTicketType,
	eventTicketTypeBody,
	eventTicketTypeErrors,
	type EventTicketTypeField,
	type EventTicketTypeInput,
} from '~/utils/event-form';

type TicketTypeRow = EventTicketTypeInput & { id?: string; key?: string };

const props = withDefaults(defineProps<{
	rows: TicketTypeRow[];
	cancelled?: boolean;
	busy?: boolean;
	persisted?: boolean;
	failure?: string;
}>(), { cancelled: false, busy: false, persisted: false, failure: '' });

const emit = defineEmits<{
	save: [payload: { id: string | null; key: string | null; input: EventTicketTypeInput }];
	remove: [key: string];
}>();

const editorOpen = defineModel<boolean>('editorOpen', { default: false });
const { t } = useI18n();
const draft = reactive(blankEventTicketType());
const editingId = ref<string | null>(null);
const editingKey = ref<string | null>(null);
const errors = ref<Partial<Record<EventTicketTypeField, 'name' | 'currency' | 'price' | 'earlyBird'>>>({});

const errorText = {
	name: 'eventManagement.ticketTypeNameRequired',
	currency: 'eventManagement.ticketTypeCurrencyInvalid',
	price: 'eventManagement.ticketTypePriceInvalid',
	earlyBird: 'eventManagement.ticketTypeEarlyBirdInvalid',
} as const;

function fieldError(field: EventTicketTypeField) {
	const code = errors.value[field];
	return code ? t(errorText[code]) : undefined;
}

function formatMoney(value: number, currency: string) {
	try {
		return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value);
	} catch {
		return `${currency} ${value}`;
	}
}

function load(row?: TicketTypeRow) {
	editingId.value = row?.id ?? null;
	editingKey.value = row?.key ?? null;
	Object.assign(draft, row
		? {
			name: row.name,
			currency_code: row.currency_code,
			price: row.price,
			early_bird_price: row.early_bird_price,
			is_active: row.is_active,
		}
		: blankEventTicketType());
	errors.value = {};
	editorOpen.value = true;
}

function startCreate() {
	load();
}

function startEdit(row: TicketTypeRow) {
	load(row);
}

function closeEditor() {
	editorOpen.value = false;
	errors.value = {};
}

function removeRow(key: string) {
	emit('remove', key);
	if (editingKey.value === key) closeEditor();
}

function commit() {
	if (!editorOpen.value || props.busy) return;
	const found = eventTicketTypeErrors(draft);
	errors.value = found;
	if (Object.keys(found).length) return;
	emit('save', {
		id: editingId.value,
		key: editingKey.value,
		input: eventTicketTypeBody(draft),
	});
	if (!props.persisted) closeEditor();
}

watch(editorOpen, async (open) => {
	if (!open) return;
	await nextTick();
	document.getElementById('event-ticket-type-name')?.focus();
});

defineExpose({ commit });
</script>
