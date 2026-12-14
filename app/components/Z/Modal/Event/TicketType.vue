<script setup lang="ts">
import {
	blankEventTicketType,
	eventTicketTypeBody,
	eventTicketTypeErrors,
	type EventTicketTypeField,
	type EventTicketTypeInput,
} from '~/utils/event-form';

type TicketTypeRow = EventTicketTypeInput & { id?: string; key?: string };

export type EventTicketTypeSave = {
	id: string | null;
	key: string | null;
	input: EventTicketTypeInput;
};

const props = withDefaults(
	defineProps<{
		ticket?: TicketTypeRow | null;
		cancelled?: boolean;
		save: (payload: EventTicketTypeSave) => Promise<string>;
	}>(),
	{ ticket: null, cancelled: false },
);

const emit = defineEmits<{
	close: [];
}>();

const { t } = useI18n();
const draft = reactive(blankEventTicketType());
const editingId = ref<string | null>(props.ticket?.id ?? null);
const editingKey = ref<string | null>(props.ticket?.key ?? null);
const title = computed(() => (editingId.value || editingKey.value ? t('eventManagement.editTicketType') : t('eventManagement.newTicketType')));
const errors = ref<Partial<Record<EventTicketTypeField, 'name' | 'description' | 'currency' | 'price' | 'earlyBird' | 'limit'>>>({});
const failure = ref('');
const busy = ref(false);
let settled = false;

const errorText = {
	name: 'eventManagement.ticketTypeNameRequired',
	description: 'eventManagement.ticketTypeDescriptionInvalid',
	currency: 'eventManagement.ticketTypeCurrencyInvalid',
	price: 'eventManagement.ticketTypePriceInvalid',
	limit: 'eventManagement.invalidLimit',
	earlyBird: 'eventManagement.ticketTypeEarlyBirdInvalid',
} as const;

if (props.ticket) {
	draft.name = props.ticket.name;
	draft.description = props.ticket.description ?? '';
	draft.currency_code = props.ticket.currency_code;
	draft.price = props.ticket.price;
	draft.early_bird_price = props.ticket.early_bird_price;
	draft.capacity = props.ticket.capacity ?? null;
	draft.entry_limit = props.ticket.entry_limit ?? 0;
	draft.is_active = props.ticket.is_active;
}

const capacityMode = ref(draft.capacity == null ? 'unlimited' : draft.capacity === 0 ? 'soldOut' : 'limited');
const entryMode = ref(!draft.entry_limit ? 'unlimited' : draft.entry_limit === 1 ? 'single' : 'multiple');
const capacityCount = ref(draft.capacity || '');
const entryCount = ref(draft.entry_limit && draft.entry_limit > 1 ? draft.entry_limit : '');
const unlimited = computed(() => ({ label: t('combo.unlimited'), value: 'unlimited' }));

function fieldError(field: EventTicketTypeField) {
	const code = errors.value[field];
	return code ? t(errorText[code]) : undefined;
}

function settle() {
	if (settled) return;
	settled = true;
	emit('close');
}

function onOpenChange(value: boolean) {
	if (!value) settle();
}

function focusName() {
	document.getElementById('event-ticket-type-name')?.focus();
}

function onEnter(event: KeyboardEvent) {
	const target = event.target;
	if (target instanceof HTMLElement && target.closest('button, [role=combobox]')) return;
	if (target instanceof HTMLTextAreaElement) return;
	if (target instanceof HTMLElement && target.closest('.ql-editor, .ql-tooltip')) return;
	event.preventDefault();
	void commit();
}

async function commit() {
	if (busy.value || settled) return;
	draft.capacity = capacityMode.value === 'unlimited' ? null : capacityMode.value === 'soldOut' ? 0 : Number(capacityCount.value);
	draft.entry_limit = entryMode.value === 'unlimited' ? 0 : entryMode.value === 'single' ? 1 : Number(entryCount.value);
	const found = eventTicketTypeErrors(draft);
	if (capacityMode.value === 'limited' && Number(capacityCount.value) < 1) found.capacity = 'limit';
	if (entryMode.value === 'multiple' && Number(entryCount.value) < 2) found.entry_limit = 'limit';
	errors.value = found;
	if (Object.keys(found).length) return;
	busy.value = true;
	failure.value = '';
	try {
		const message = await props.save({
			id: editingId.value,
			key: editingKey.value,
			input: eventTicketTypeBody(draft),
		});
		if (message) {
			failure.value = message;
			return;
		}
		settle();
	} catch (error) {
		failure.value = error instanceof Error ? error.message : String(error);
	} finally {
		busy.value = false;
	}
}
</script>

<template>
	<UModal
		:title="title"
		scrollable
		:dismissible="!busy"
		:close="{ onClick: () => settle() }"
		:ui="{ content: 'w-full sm:max-w-2xl', footer: 'justify-end max-sm:px-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]' }"
		@update:open="onOpenChange"
		@after:enter="focusName"
	>
		<template #body>
			<div class="space-y-4" @keydown.enter="onEnter">
				<UAlert v-if="failure" color="error" :title="failure" role="alert" />
				<UFormField :label="t('eventManagement.ticketName')" name="name" required :error="fieldError('name')">
					<UInput id="event-ticket-type-name" v-model="draft.name" class="w-full" maxlength="200" required />
				</UFormField>
				<UFormField :label="t('eventManagement.description')" name="description" :error="fieldError('description')">
					<ZInputProductLongDescriptionEditor
						:model-value="draft.description"
						:read-only="cancelled"
						:placeholder="t('eventManagement.ticketDescriptionPlaceholder')"
						@update:model-value="draft.description = $event"
					/>
				</UFormField>
				<div class="grid gap-4 sm:grid-cols-2">
					<UFormField v-if="errors.currency_code" :label="t('eventManagement.currency')" name="currency_code" required :error="fieldError('currency_code')">
						<UInput
							:model-value="draft.currency_code"
							class="w-full"
							maxlength="3"
							required
							@update:model-value="draft.currency_code = String($event ?? '').toUpperCase()"
						/>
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
				<div class="grid gap-4 rounded-lg border border-default bg-elevated/30 p-4 sm:grid-cols-2">
					<div class="min-w-0 space-y-3">
						<UFormField :label="t('eventManagement.capacity')" :help="t('eventManagement.capacityHelp')" :ui="{ help: 'text-xs leading-5 text-toned' }">
							<USelect v-model="capacityMode" class="w-full" :items="[unlimited, { label: t('eventManagement.limited'), value: 'limited' }, { label: t('eventManagement.soldOut'), value: 'soldOut' }]" @update:model-value="delete errors.capacity" />
						</UFormField>
						<UFormField v-if="capacityMode === 'limited'" :label="t('eventManagement.capacityCount')" name="capacity" required :error="errors.capacity ? t('eventManagement.countError', { min: 1 }) : undefined">
							<UInput v-model="capacityCount" class="w-full" type="number" min="1" step="1" inputmode="numeric" />
						</UFormField>
					</div>
					<div class="min-w-0 space-y-3">
						<UFormField :label="t('eventManagement.entryLimit')" :help="t('eventManagement.entryLimitHelp')" :ui="{ help: 'text-xs leading-5 text-toned' }">
							<USelect v-model="entryMode" class="w-full" :items="[unlimited, { label: t('eventManagement.single'), value: 'single' }, { label: t('eventManagement.multiple'), value: 'multiple' }]" @update:model-value="delete errors.entry_limit" />
						</UFormField>
						<UFormField v-if="entryMode === 'multiple'" :label="t('eventManagement.entryCount')" name="entry_limit" required :error="errors.entry_limit ? t('eventManagement.countError', { min: 2 }) : undefined">
							<UInput v-model="entryCount" class="w-full" type="number" min="2" step="1" inputmode="numeric" />
						</UFormField>
					</div>
				</div>
				<UCheckbox v-model="draft.is_active" :label="t('eventManagement.available')" />
			</div>
		</template>
		<template #footer>
			<UButton type="button" variant="ghost" class="min-h-11" :disabled="busy" @click="settle">
				{{ t('eventManagement.close') }}
			</UButton>
			<UButton type="button" class="min-h-11" :loading="busy" @click="commit">
				{{ t('eventManagement.saveType') }}
			</UButton>
		</template>
	</UModal>
</template>
