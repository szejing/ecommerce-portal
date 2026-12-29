<template>
	<UCard id="section-voucher-eligibility" class="scroll-mt-4 shadow-md" tabindex="-1" aria-labelledby="voucher-eligibility-heading">
		<template #header>
			<h2 id="voucher-eligibility-heading" class="text-xl font-semibold">{{ s('title') }}</h2>
			<p class="mt-1 text-sm text-muted">{{ s('description') }}</p>
		</template>

		<div class="space-y-4">
			<p v-if="error" role="alert" class="text-sm text-error">{{ error }}</p>
			<p v-if="!scope && !create" class="text-sm text-muted">{{ s('legacy') }}</p>
			<p v-if="loading" role="status" class="text-sm text-muted">{{ s('loading') }}</p>
			<div v-else-if="!options && !readOnly" class="space-y-2">
				<p class="text-sm text-muted">{{ s('optionsUnavailable') }}</p>
				<UButton type="button" variant="outline" color="neutral" @click="emit('retry')">{{ s('retry') }}</UButton>
			</div>

			<template v-if="options && !readOnly">
				<UButton v-if="!scope && !create" type="button" variant="outline" @click="scope = defaultVoucherScope(options.package)">
					{{ s('setEligibility') }}
				</UButton>
				<div v-if="packageMismatch" class="space-y-2">
					<p class="text-sm text-muted">{{ s('packageMismatch') }}</p>
					<UButton type="button" variant="outline" @click="scope = defaultVoucherScope(options.package)">
						{{ s('usePackageDefaults') }}
					</UButton>
				</div>
				<template v-else-if="scope">
					<fieldset v-if="options.package !== Package.EVENTS" class="space-y-2">
						<legend class="text-sm font-medium">{{ s('commerceItems') }}</legend>
						<UCheckbox :model-value="scope.commerce?.includes('product') ?? false" :label="s('products')" @update:model-value="toggleCommerce('product', $event === true)" />
						<UCheckbox :model-value="scope.commerce?.includes('service') ?? false" :label="s('services')" @update:model-value="toggleCommerce('service', $event === true)" />
					</fieldset>

					<UCheckbox v-if="options.package === Package.FULL" :model-value="!!scope.event" :label="s('includeEvents')" @update:model-value="toggleEvent($event === true)" />

					<div v-if="scope.event && options.package !== Package.ECOMMERCE" class="space-y-4 rounded-lg border border-default p-4">
						<UFormField v-if="options.package === Package.FULL" :label="s('eventItems')">
							<USelect v-model="scope.event.items" :items="eventItemOptions" class="w-full sm:w-64" />
						</UFormField>
						<p v-else class="text-sm font-medium">{{ s('tickets') }}</p>

						<UFormField :label="s('events')">
							<URadioGroup :model-value="scope.event.events === undefined ? 'all' : 'selected'" :items="eventModes" @update:model-value="setEventMode($event)" />
						</UFormField>
						<template v-if="scope.event.events !== undefined">
							<UFormField :label="s('chooseEvents')">
								<USelectMenu :model-value="scope.event.events.map(({ id }) => id)" :items="eventChoices" value-key="id" label-key="name" multiple :search-input="{ placeholder: s('searchEvents') }" :placeholder="s('chooseEvents')" class="w-full" @update:model-value="selectEvents" />
							</UFormField>

							<fieldset v-for="selection in scope.event.events" :key="selection.id" class="space-y-3 rounded-lg bg-elevated/60 p-3">
								<legend class="px-1 text-sm font-medium">{{ eventName(selection.id) }}</legend>
								<UFormField :label="s('ticketTypes')" :description="scope.event.items !== 'tickets' ? s('merchandiseHint') : undefined">
									<URadioGroup :model-value="selection.ticket_type_ids === undefined ? 'all' : 'selected'" :items="ticketModes" @update:model-value="setTicketMode(selection, $event)" />
								</UFormField>
								<UFormField v-if="selection.ticket_type_ids !== undefined" :label="s('chooseTickets')">
									<USelectMenu v-model="selection.ticket_type_ids" :items="ticketChoices(selection)" value-key="id" label-key="name" multiple :search-input="{ placeholder: s('searchTickets') }" :placeholder="s('chooseTickets')" class="w-full" />
								</UFormField>
							</fieldset>
						</template>
					</div>
				</template>
			</template>
			<UButton v-if="!create && dirty && !readOnly" type="button" variant="ghost" color="neutral" @click="reset">
				{{ s('reset') }}
			</UButton>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import { Package } from 'yeppi-common';
import { defaultVoucherScope, voucherScopeFields, type VoucherCommerceItem, type VoucherEventSelection, type VoucherScope, type VoucherScopeOptions } from '~/utils/voucher/scope';

const props = defineProps<{
	options?: VoucherScopeOptions;
	loading: boolean;
	create?: boolean;
	readOnly?: boolean;
	dirty?: boolean;
	error?: string;
}>();
const emit = defineEmits<{ retry: []; reset: [] }>();
const scope = defineModel<VoucherScope>();
const { t } = useI18n();
const s = (key: string) => t(`components.voucherScope.${key}`);
const packageMismatch = computed(() => voucherScopeFields(scope.value, undefined, props.options, true).error === 'packageMismatch');
const eventItemOptions = computed(() => [
	{ value: 'tickets' as const, label: s('tickets') },
	{ value: 'merchandise' as const, label: s('merchandise') },
	{ value: 'both' as const, label: s('both') },
]);
const eventModes = computed(() => [
	{ value: 'all', label: s('allEvents') },
	{ value: 'selected', label: s('selectedEvents') },
]);
const ticketModes = computed(() => [
	{ value: 'all', label: s('allTickets') },
	{ value: 'selected', label: s('selectedTickets') },
]);

const findEvent = (id: string) => props.options?.events.find(event => event.id === id);
const eventName = (id: string) => findEvent(id)?.name ?? id;
const eventChoices = computed(() => [
	...(props.options?.events ?? []),
	...(scope.value?.event?.events ?? []).filter(({ id }) => !findEvent(id)).map(({ id }) => ({ id, name: id })),
]);
function ticketChoices(selection: VoucherEventSelection) {
	const items = findEvent(selection.id)?.ticket_types ?? [];
	return [...items, ...((selection.ticket_type_ids ?? []).filter(id => !items.some(ticket => ticket.id === id)).map(id => ({ id, name: id })))];
}

let lastEvent: VoucherScope['event'];
let selectedEvents: VoucherEventSelection[] = [];
const selectedTickets = new Map<string, string[]>();

function reset() {
	lastEvent = undefined;
	selectedEvents = [];
	selectedTickets.clear();
	emit('reset');
}

function toggleCommerce(item: VoucherCommerceItem, include: boolean) {
	if (!scope.value) return;
	const items = new Set(scope.value.commerce);
	if (include) items.add(item);
	else items.delete(item);
	scope.value.commerce = items.size ? [...items].sort() : undefined;
}

function toggleEvent(include: boolean) {
	if (!scope.value) return;
	if (include) scope.value.event = lastEvent ?? { items: 'tickets' };
	else {
		lastEvent = scope.value.event;
		scope.value.event = undefined;
	}
}

function setEventMode(mode: unknown) {
	const event = scope.value?.event;
	if (!event) return;
	if (mode === 'selected' && event.events === undefined) event.events = selectedEvents;
	else if (mode === 'all' && event.events !== undefined) {
		selectedEvents = event.events;
		event.events = undefined;
	}
}

function selectEvents(ids: string[]) {
	const event = scope.value?.event;
	if (!event) return;
	for (const { id, ticket_type_ids } of event.events ?? []) {
		if (!ids.includes(id) && ticket_type_ids) selectedTickets.set(id, ticket_type_ids);
	}
	event.events = ids.map(id => event.events?.find(item => item.id === id) ?? { id, ticket_type_ids: selectedTickets.get(id) });
}

function setTicketMode(selection: VoucherEventSelection, mode: unknown) {
	if (mode === 'selected' && selection.ticket_type_ids === undefined) selection.ticket_type_ids = selectedTickets.get(selection.id) ?? [];
	else if (mode === 'all') {
		if (selection.ticket_type_ids) selectedTickets.set(selection.id, selection.ticket_type_ids);
		selection.ticket_type_ids = undefined;
	}
}
</script>
