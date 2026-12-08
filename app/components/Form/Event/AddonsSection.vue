<template>
	<UCard>
		<template #header>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 class="font-semibold text-highlighted">{{ t('eventManagement.addons.title') }}</h2>
					<p class="text-sm text-muted">{{ t('eventManagement.addons.description') }}</p>
				</div>
				<UButton
					v-if="!cancelled"
					type="button"
					color="success"
					variant="solid"
					icon="i-lucide-plus"
					class="min-h-11"
					:disabled="busy"
					@click="openPicker"
				>
					{{ t('eventManagement.addons.addItem') }}
				</UButton>
			</div>
		</template>

		<div class="space-y-6">
			<div class="grid gap-4 sm:grid-cols-2">
				<UFormField
					:label="t('eventManagement.addons.requirementLabel')"
					:help="t('eventManagement.addons.requirementHelp')"
				>
					<USelect
						v-model="requirement"
						:items="requirementOptions"
						:disabled="cancelled || busy"
						class="min-h-11 w-full"
					/>
				</UFormField>
				<UFormField
					:label="t('eventManagement.addons.quantityModeLabel')"
					:help="t('eventManagement.addons.quantityModeHelp')"
				>
					<USelect
						v-model="quantityMode"
						:items="quantityModeOptions"
						:disabled="cancelled || busy"
						class="min-h-11 w-full"
					/>
				</UFormField>
			</div>

			<p v-if="!addons.length" class="rounded-lg border border-dashed border-default px-4 py-6 text-center text-sm text-muted">
				{{ t('eventManagement.addons.empty') }}
			</p>

			<ul v-else class="divide-y divide-default rounded-lg border border-default">
				<li
					v-for="(item, index) in addons"
					:key="item.product_code"
					class="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
				>
					<div class="flex min-w-0 flex-1 items-center gap-3">
						<ZImage :src="item.thumbnail_url || ''" :width="40" :height="40" />
						<div class="min-w-0 flex-1">
							<div class="flex flex-wrap items-center gap-2">
								<span class="wrap-anywhere font-medium text-highlighted">{{ item.name }}</span>
								<UBadge v-if="item.composition === 'fixed_combo'" size="xs" variant="soft" color="info">
									{{ t('eventManagement.addons.comboBadge') }}
								</UBadge>
								<UBadge v-if="!item.is_purchasable" size="xs" variant="soft" color="warning">
									{{ t('eventManagement.addons.unavailableBadge') }}
								</UBadge>
							</div>
							<p class="wrap-anywhere font-mono text-xs text-muted">{{ item.product_code }}</p>
						</div>
					</div>
					<div v-if="!cancelled" class="flex items-center gap-1">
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
			</ul>

			<div v-if="showSave && !cancelled" class="flex justify-end">
				<UButton
					type="button"
					icon="i-lucide-check"
					class="min-h-11"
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
	cancelled: boolean;
	busy: boolean;
	showSave?: boolean;
}>(), { showSave: true });

const requirement = defineModel<EventAddonRequirement>('requirement', { required: true });
const quantityMode = defineModel<EventAddonQuantityMode>('quantityMode', { required: true });

const emit = defineEmits<{
	add: [product: Product];
	move: [index: number, direction: -1 | 1];
	remove: [productCode: string];
	save: [];
}>();

const { t } = useI18n();
const overlay = useOverlay();
const pickerOpen = ref(false);

const requirementOptions = computed(() => [
	{ label: t('eventManagement.addons.requirementOptional'), value: EventAddonRequirement.OPTIONAL },
	{ label: t('eventManagement.addons.requirementCompulsory'), value: EventAddonRequirement.COMPULSORY },
]);

const quantityModeOptions = computed(() => [
	{ label: t('eventManagement.addons.quantityAny'), value: EventAddonQuantityMode.ANY_QTY },
	{ label: t('eventManagement.addons.quantityFollowTicket'), value: EventAddonQuantityMode.FOLLOW_TICKET_QTY },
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
			emit('add', picked);
		}
	} finally {
		pickerOpen.value = false;
	}
}
</script>
