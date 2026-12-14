<template>
	<UCard class="@container">
		<template #header>
			<div class="flex flex-col gap-3 @xl:flex-row @xl:items-start">
				<div class="flex min-w-0 flex-1 items-start gap-3">
					<span class="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
						<UIcon name="i-lucide-shopping-bag" class="size-5" aria-hidden="true" />
					</span>
					<div class="min-w-0">
						<div class="flex items-center gap-2">
							<h2 class="font-semibold text-highlighted">{{ t('eventManagement.addons.title') }}</h2>
							<UBadge v-if="addons.length" color="neutral" variant="subtle" size="sm" class="rounded-full">{{ addons.length }}</UBadge>
						</div>
						<p class="mt-1 text-sm text-muted">
							{{ t('eventManagement.addons.description') }}
						</p>
					</div>
				</div>
				<UButton
					v-if="!cancelled"
					type="button"
					color="success"
					variant="solid"
					icon="i-lucide-plus"
					class="min-h-11 shrink-0 justify-center"
					:disabled="busy || pickerOpen"
					@click="openPicker"
				>
					{{ t('eventManagement.addons.addItem') }}
				</UButton>
			</div>
		</template>

		<div class="@container space-y-6">
			<UEmpty v-if="!addons.length" icon="i-lucide-package-open" variant="subtle" :description="t('eventManagement.addons.empty')" />

			<div v-else class="overflow-hidden rounded-lg border border-default">
				<div v-if="required" class="hidden items-center gap-4 border-b border-default bg-elevated/50 px-4 py-2.5 text-xs font-semibold text-toned @min-[42rem]:flex">
					<span class="flex-1">{{ t('eventManagement.addons.title') }}</span>
					<span class="w-[34%]">{{ t('eventManagement.addons.applicable') }}</span>
					<span v-if="!cancelled" class="w-36" aria-hidden="true" />
				</div>
				<ol class="divide-y divide-default">
					<li
						v-for="(item, index) in addons"
						:key="item.product_code"
						class="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 focus-within:bg-elevated/40 @min-[42rem]:flex-nowrap"
					>
						<div class="flex w-full min-w-0 items-center gap-3 @min-[42rem]:flex-1">
							<span aria-hidden="true" class="text-xs font-medium text-muted tabular-nums">{{ index + 1 }}</span>
							<ZImage :src="item.thumbnail_url || ''" :width="40" :height="40" />
							<div class="min-w-0 flex-1">
								<div class="flex flex-wrap items-center gap-2">
									<span class="wrap-anywhere text-sm font-medium text-highlighted">{{ item.name }}</span>
									<UBadge v-if="item.composition === 'fixed_combo'" size="xs" variant="soft" color="info">
										{{ t('eventManagement.addons.comboBadge') }}
									</UBadge>
									<UBadge v-if="!item.is_purchasable" size="xs" variant="soft" color="warning">
										{{ t('eventManagement.addons.unavailableBadge') }}
									</UBadge>
								</div>
								<p class="mt-1 wrap-anywhere font-mono text-xs text-muted">{{ item.product_code }}</p>
							</div>
						</div>
						<UFormField v-if="required" :label="t('eventManagement.addons.applicable')" class="w-full min-w-0 @min-[42rem]:w-[34%]" :ui="{ label: 'text-xs font-medium @min-[42rem]:sr-only' }">
							<USelectMenu
								:model-value="item.ticket_type_ids ?? []"
								:items="ticketOptions"
								value-key="value"
								multiple
								:placeholder="t('eventManagement.addons.allTickets')"
								:disabled="cancelled || busy || !ticketOptions.length"
								:aria-label="t('eventManagement.addons.applicable') + ' · ' + item.name"
								class="min-h-11 w-full"
								@update:model-value="emit('assign', item.product_code, $event)"
							/>
						</UFormField>
						<div v-if="!cancelled" class="ml-auto flex w-36 shrink-0 items-center justify-between">
							<UButton
								type="button"
								variant="ghost"
								color="neutral"
								size="sm"
								icon="i-lucide-arrow-up"
								class="size-11 justify-center"
								:disabled="busy || index === 0"
								:aria-label="t('eventManagement.addons.moveUp', { name: item.name })"
								@click="emit('move', index, -1)"
							/>
							<UButton
								type="button"
								variant="ghost"
								color="neutral"
								size="sm"
								icon="i-lucide-arrow-down"
								class="size-11 justify-center"
								:disabled="busy || index === addons.length - 1"
								:aria-label="t('eventManagement.addons.moveDown', { name: item.name })"
								@click="emit('move', index, 1)"
							/>
							<UButton
								type="button"
								variant="ghost"
								color="error"
								size="sm"
								icon="i-lucide-trash-2"
								class="size-11 justify-center"
								:disabled="busy"
								:aria-label="t('eventManagement.addons.removeNamed', { name: item.name })"
								@click="emit('remove', item.product_code)"
							/>
						</div>
					</li>
				</ol>
				<p v-if="required" class="border-t border-default bg-elevated/30 px-4 py-2.5 text-xs leading-5 text-muted">
					{{ t(ticketOptions.length ? 'eventManagement.addons.assignmentHelp' : 'eventManagement.noTicketTypes') }}
				</p>
			</div>

			<template v-if="addons.length">
				<URadioGroup
					v-model="requirement"
					name="merchandise_requirement"
					:legend="t('eventManagement.addons.requirementLabel')"
					:items="requirementOptions"
					:disabled="cancelled || busy"
					variant="card"
					:ui="radioUi"
				/>
				<URadioGroup
					v-if="required"
					v-model="quantityMode"
					name="merchandise_quantity"
					:legend="t('eventManagement.addons.quantityModeLabel')"
					:items="quantityModeOptions"
					:disabled="cancelled || busy"
					variant="card"
					:ui="radioUi"
				/>
			</template>

			<div v-if="showSave && !cancelled" class="flex justify-end">
				<UButton
					type="button"
					icon="i-lucide-check"
					class="min-h-11 w-full justify-center @xl:w-auto"
					:loading="busy"
					@click="emit('save')"
				>
					{{ t('eventManagement.addons.save') }}
				</UButton>
			</div>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import { EventAddonQuantityMode, EventAddonRequirement } from 'yeppi-common';
import { LazyZModalEventAddOnListing } from '#components';
import type { EventAddonRow } from '~/utils/event-form';
import type { Product } from '~/utils/types/product';

const props = withDefaults(defineProps<{
	addons: EventAddonRow[];
	ticketTypes?: { id?: string; key?: string; name: string }[];
	cancelled: boolean;
	busy: boolean;
	showSave?: boolean;
}>(), { showSave: true });

const requirement = defineModel<EventAddonRequirement>('requirement', { required: true });
const quantityMode = defineModel<EventAddonQuantityMode>('quantityMode', { required: true });

const emit = defineEmits<{
	add: [product: Product];
	assign: [code: string, ids: string[]];
	move: [index: number, direction: -1 | 1];
	remove: [productCode: string];
	save: [];
}>();

const { t } = useI18n();
const overlay = useOverlay();
const pickerOpen = ref(false);

const required = computed(() => requirement.value === EventAddonRequirement.COMPULSORY);
const radioUi = {
	fieldset: 'grid gap-3 @min-[39rem]:grid-cols-2',
	legend: 'mb-2 text-sm font-medium text-highlighted',
	label: 'font-semibold text-highlighted',
	description: 'text-sm text-muted',
};

const ticketOptions = computed(() => (props.ticketTypes ?? []).flatMap(ticket => {
	const value = ticket.id ?? ticket.key;
	return value ? [{ label: ticket.name, value }] : [];
}));

const requirementOptions = computed(() => [
	{ label: t('eventManagement.addons.requirementOptional'), description: t('eventManagement.addons.requirementOptionalHelp'), value: EventAddonRequirement.OPTIONAL },
	{ label: t('eventManagement.addons.requirementCompulsory'), description: t('eventManagement.addons.requirementCompulsoryHelp'), value: EventAddonRequirement.COMPULSORY },
]);

const quantityModeOptions = computed(() => [
	{ label: t('eventManagement.addons.quantityAny'), description: t('eventManagement.addons.quantityAnyHelp'), value: EventAddonQuantityMode.ANY_QTY },
	{ label: t('eventManagement.addons.quantityFollowTicket'), description: t('eventManagement.addons.quantityFollowTicketHelp'), value: EventAddonQuantityMode.FOLLOW_TICKET_QTY },
]);

async function openPicker() {
	if (pickerOpen.value) return;
	pickerOpen.value = true;
	const picker = overlay.create(LazyZModalEventAddOnListing, { destroyOnClose: true });
	try {
		const picked = await picker.open({
			excludeProductCodes: props.addons.map((row) => row.product_code),
		}).result;
		if (picked && !props.busy && !props.cancelled) {
			for (const product of picked) emit('add', product);
		}
	} finally {
		pickerOpen.value = false;
	}
}
</script>
