<template>
	<UCard class="rounded-xl shadow-lg ring-primary/20">
		<template #header>
			<div class="flex items-start gap-3">
				<UIcon name="i-lucide-clipboard-check" class="size-8 shrink-0 text-primary" aria-hidden="true" />
				<div>
					<h2 class="text-lg font-semibold text-highlighted">{{ t('eventManagement.reviewTitle') }}</h2>
					<p class="mt-1 text-sm text-muted">{{ t('eventManagement.reviewHelp') }}</p>
				</div>
			</div>
		</template>
		<div class="space-y-4">
			<div v-if="imageUrls.length" class="flex flex-wrap gap-2">
				<img
					v-for="(url, index) in imageUrls"
					:key="url"
					:src="url"
					:alt="`${t('eventManagement.thumbnails')} ${index + 1}`"
					class="size-16 rounded-lg border border-default object-cover"
					@error="onImageError"
				/>
			</div>
			<section v-for="group in groups" :key="group.title" class="rounded-xl bg-elevated/60 p-4">
				<h3 class="mb-3 text-sm font-semibold text-highlighted">{{ group.title }}</h3>
				<dl class="space-y-3 text-sm">
					<div v-for="row in group.rows" :key="row.label" class="space-y-1">
						<dt class="text-muted">{{ row.label }}</dt>
						<dd class="font-medium text-default wrap-anywhere">{{ row.value || t('common.notSet') }}</dd>
					</div>
				</dl>
			</section>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import { ticketDescriptionPlain, type EventDetailsForm, type EventPolicyOption, type EventTicketTypeInput } from '~/utils/event-form';

const props = defineProps<{
	state: EventDetailsForm;
	policies: EventPolicyOption[];
	imageUrls: string[];
	ticketTypes?: EventTicketTypeInput[];
}>();
const { t } = useI18n();
// These are event-local input values; do not convert them to the browser's time zone.
const dateLabel = (value: string) => value.replace('T', ' ');
const requirements = computed(() => [
	props.state.require_license_photo && t('eventManagement.requireLicensePhoto'),
	props.state.require_ic_no && t('eventManagement.requireIcNo'),
	props.state.require_vehicle && t('eventManagement.requireVehicle'),
].filter(Boolean).join(', '));
const groups = computed(() => [
	{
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
		title: t('eventManagement.schedule'),
		rows: [
			{ label: t('eventManagement.starts'), value: dateLabel(props.state.starts_at) },
			{ label: t('eventManagement.ends'), value: dateLabel(props.state.ends_at) },
			{ label: t('eventManagement.timezone'), value: props.state.timezone },
			{ label: t('eventManagement.salesOpen'), value: dateLabel(props.state.sales_start) || t('eventManagement.salesOpenDefault') },
			{ label: t('eventManagement.salesClose'), value: dateLabel(props.state.sales_end) || t('eventManagement.salesCloseDefault') },
			...(props.state.early_bird_start || props.state.early_bird_end
				? [
						{ label: t('eventManagement.earlyStart'), value: dateLabel(props.state.early_bird_start) },
						{ label: t('eventManagement.earlyEnd'), value: dateLabel(props.state.early_bird_end) },
					]
				: []),
		],
	},
	{
		title: t('eventManagement.additionalSettings'),
		rows: [
			{ label: t('eventManagement.checkoutDetails'), value: props.policies.find((policy) => policy.value === props.state.participant_policy)?.label },
			...(requirements.value ? [{ label: t('eventManagement.requiredAtCheckout'), value: requirements.value }] : []),
		],
	},
	...(props.ticketTypes
		? [
				{
					title: t('eventManagement.ticketTypes'),
					rows: props.ticketTypes.length
						? props.ticketTypes.map((row) => ({
								label: row.name,
								value: [
									formatMoney(row.price, row.currency_code),
									row.early_bird_price != null ? t('eventManagement.earlyBird', { price: formatMoney(row.early_bird_price, row.currency_code) }) : '',
									ticketDescriptionPlain(row.description),
									row.is_active ? '' : t('eventManagement.inactive'),
								]
									.filter(Boolean)
									.join(' · '),
							}))
						: [{ label: t('eventManagement.ticketTypes'), value: t('eventManagement.noTicketTypes') }],
				},
			]
		: []),
]);

function formatMoney(value: number, currency: string) {
	try {
		return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value);
	} catch {
		return `${currency} ${value}`;
	}
}

function onImageError(event: Event) {
	const image = event.target as HTMLImageElement;
	image.onerror = null;
	image.src = '/svg/product-holder.svg';
}
</script>
