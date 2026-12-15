<template>
	<UCard class="overflow-hidden rounded-xl shadow-sm" :ui="{ body: 'p-0 sm:p-0', header: 'p-3 sm:p-3' }">
		<template v-if="!embedded" #header>
			<div class="flex items-center justify-between gap-2">
				<h2 class="font-semibold text-highlighted">{{ t('eventManagement.storefrontPreview') }}</h2>
				<UButton
					icon="i-lucide-expand"
					color="neutral"
					variant="ghost"
					:aria-label="t('eventManagement.expandPreview')"
					:title="t('eventManagement.expandPreview')"
					@click="expanded = true"
				/>
			</div>
		</template>
		<StorefrontPreview v-bind="preview" />
		<UModal v-if="!embedded" v-model:open="expanded" :title="t('eventManagement.storefrontPreview')" :ui="{ content: 'sm:max-w-5xl', body: 'p-0 sm:p-0' }">
			<template #body>
				<StorefrontPreview v-bind="preview" />
			</template>
		</UModal>
		<details class="@container space-y-5 border-t border-default p-4 wrap-anywhere">
			<summary class="cursor-pointer font-semibold text-highlighted">{{ t('eventManagement.reviewTitle') }}</summary>
			<section v-for="group in groups" :key="group.title">
				<h3 class="flex items-center gap-2 rounded-lg bg-elevated px-3 py-2 text-sm font-semibold text-highlighted">
					<UIcon :name="group.icon" class="size-4 shrink-0 text-primary" aria-hidden="true" />
					{{ group.title }}
				</h3>
				<dl class="divide-y divide-default text-sm">
					<div v-for="row in group.rows" :key="row.label" class="grid gap-0.5 py-2 last:pb-0" :class="{ '@xs:grid-cols-[2fr_3fr] @xs:gap-3': !group.schedule }">
						<dt class="text-toned">{{ row.label }}</dt>
						<dd class="font-medium text-highlighted tabular-nums" :class="{ '@xs:text-right': !group.schedule }">
							<template v-if="row.value">{{ row.value }}</template>
							<span v-else class="font-normal italic text-toned">{{ t('common.notSet') }}</span>
						</dd>
					</div>
				</dl>
			</section>
			<section v-if="ticketTypes" class="space-y-3">
				<h3 class="flex items-center gap-2 rounded-lg bg-elevated px-3 py-2 text-sm font-semibold text-highlighted">
					<UIcon name="i-lucide-ticket" class="size-4 shrink-0 text-primary" aria-hidden="true" />
					{{ t('eventManagement.ticketTypes') }}
					<span class="ml-auto tabular-nums">{{ ticketTypes.length }}</span>
				</h3>
				<p v-if="!ticketTypes.length" class="text-sm text-toned">{{ t('eventManagement.noTicketTypes') }}</p>
				<article v-for="(ticket, index) in tickets" :key="index" class="rounded-lg border border-default p-3 text-sm">
					<div class="flex flex-wrap items-center justify-between gap-2 border-b border-default pb-2">
						<h4 class="font-semibold text-highlighted">{{ ticket.name || t('common.notSet') }}</h4>
						<UBadge :color="ticket.active ? 'success' : 'neutral'" variant="soft">
							{{ ticket.active ? t('common.active') : t('eventManagement.inactive') }}
						</UBadge>
					</div>
					<dl class="mt-2 space-y-2">
						<div v-for="row in ticket.rows" :key="row.label" class="flex flex-wrap justify-between gap-x-2">
							<dt class="text-toned">{{ row.label }}</dt>
							<dd class="ml-auto text-right font-semibold text-highlighted tabular-nums">{{ row.value }}</dd>
						</div>
					</dl>
					<p v-if="ticket.description" class="mt-3 whitespace-pre-line text-toned">{{ ticket.description }}</p>
				</article>
			</section>
		</details>
	</UCard>
</template>

<script setup lang="ts">
import StorefrontPreview from './StorefrontPreview.vue';
import { ticketDescriptionPlain, type EventDetailsForm, type EventPolicyOption, type EventTicketTypeInput } from '~/utils/event-form';

const props = defineProps<{
	embedded?: boolean;
	state: EventDetailsForm;
	policies: EventPolicyOption[];
	imageUrls: string[];
	ticketTypes?: EventTicketTypeInput[];
}>();
const { t } = useI18n();
const expanded = ref(false);
const preview = computed(() => {
	const active = props.ticketTypes?.filter((ticket) => ticket.is_active) ?? [];
	const cheapest = active.slice().sort((a, b) => a.price - b.price)[0];
	return {
		state: props.state,
		imageUrls: props.imageUrls,
		date: dateRange(props.state.starts_at, props.state.ends_at),
		fromPrice: cheapest ? formatMoney(cheapest.price, cheapest.currency_code) : '',
		tickets: active.map((ticket) => ({
			name: ticket.name,
			description: ticket.description,
			price: formatMoney(ticket.price, ticket.currency_code),
		})),
	};
});

// These are event-local input values; do not convert them to the browser's time zone.
function dateRange(start: string, end: string, sales = false) {
	const from = start.slice(0, 10) || t(sales ? 'eventManagement.salesOpenDefault' : 'common.notSet');
	const to = end.slice(0, 10) || t(sales ? 'eventManagement.salesCloseDefault' : 'common.notSet');
	return `${from} – ${to}`;
}
const requirements = computed(() => [
	props.state.require_license_photo && t('eventManagement.requireLicensePhoto'),
	props.state.require_ic_no && t('eventManagement.requireIcNo'),
	props.state.require_vehicle && t('eventManagement.requireVehicle'),
].filter(Boolean).join(', '));
const groups = computed(() => [
	{
		icon: 'i-lucide-map-pin',
		title: t('eventManagement.eventDetails'),
		rows: [
			{ label: t('eventManagement.name'), value: props.state.name },
			{ label: t('eventManagement.venue'), value: props.state.venue },
			...(props.state.latitude != null || props.state.longitude != null
				? [
						{ label: t('components.zInput.latitude'), value: props.state.latitude?.toString() ?? '' },
						{ label: t('components.zInput.longitude'), value: props.state.longitude?.toString() ?? '' },
					]
				: []),
		],
	},
	{
		icon: 'i-lucide-calendar-days',
		schedule: true,
		title: t('eventManagement.schedule'),
		rows: [
			{ label: t('eventManagement.reviewEventDate'), value: dateRange(props.state.starts_at, props.state.ends_at) },
			{ label: t('eventManagement.reviewSalesDate'), value: dateRange(props.state.sales_start, props.state.sales_end, true) },
			...(props.state.early_bird_start || props.state.early_bird_end
				? [{ label: t('eventManagement.reviewEarlyBirdDate'), value: dateRange(props.state.early_bird_start, props.state.early_bird_end) }]
				: []),
		],
	},
	{
		icon: 'i-lucide-clipboard-list',
		title: t('eventManagement.additionalSettings'),
		rows: [
			{ label: t('eventManagement.checkoutDetails'), value: props.policies.find((policy) => policy.value === props.state.participant_policy)?.label },
			...(requirements.value ? [{ label: t('eventManagement.requiredAtCheckout'), value: requirements.value }] : []),
		],
	},
]);

const tickets = computed(() =>
	props.ticketTypes?.map((ticket) => ({
		name: ticket.name,
		active: ticket.is_active,
		description: ticketDescriptionPlain(ticket.description),
		rows: [
			{ label: t('eventManagement.price'), value: formatMoney(ticket.price, ticket.currency_code) },
			...(ticket.early_bird_price != null
				? [{ label: t('eventManagement.earlyPrice'), value: formatMoney(ticket.early_bird_price, ticket.currency_code) }]
				: []),
			{ label: t('eventManagement.capacity'), value: ticket.capacity ?? t('combo.unlimited') },
			{ label: t('eventManagement.entryLimit'), value: ticket.entry_limit || t('combo.unlimited') },
		],
	})),
);

function formatMoney(value: number, currency: string) {
	try {
		return new Intl.NumberFormat(currency === 'MYR' ? 'en-MY' : undefined, { style: 'currency', currency }).format(value);
	} catch {
		return `${currency} ${value}`;
	}
}
</script>
