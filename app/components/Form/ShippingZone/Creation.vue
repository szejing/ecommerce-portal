<template>
	<div class="w-full">
		<UForm ref="formRef" :schema="schema" :state="new_shipping_zone" class="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-12 lg:gap-6 lg:mb-6" @submit="submitForm">
			<div class="min-w-0 space-y-3 lg:col-span-9 lg:space-y-6">
				<ZInputShippingZoneDetailsSection :state="new_shipping_zone" :method-options="methodOptions" code-force-uppercase />
			</div>

			<div class="lg:col-span-3">
				<div class="lg:sticky lg:top-4">
					<FormShippingZoneReviewSummary :summary="reviewSummary" subtitle-key="components.shippingZoneForm.reviewSubtitleCreate" />
				</div>
			</div>
		</UForm>
	</div>
</template>

<script setup lang="ts">
import type { FormSubmitEvent } from '#ui/types';
import { formatCurrency } from 'yeppi-common';
import type { z } from 'zod';
import { CreateShippingZoneValidation } from '~/utils/schema';
import { formatConditionValues } from '~/utils/shipping-zone-conditions';

const { t } = useI18n();
const schema = computed(() => CreateShippingZoneValidation(t));
type Schema = z.output<ReturnType<typeof CreateShippingZoneValidation>>;

const zoneStore = useShippingZoneStore();
const { new_shipping_zone } = storeToRefs(zoneStore);
const shippingMethodStore = useShippingMethodStore();

const formRef = ref<{ submit: () => void } | null>(null);

const methodOptions = ref<{ label: string; value: string }[]>([]);

const currencyCode = 'MYR';

const methodsSummaryLabel = (ids: string[], options: { label: string; value: string }[]) => {
	if (!ids.length) {
		return t('common.notSet');
	}
	const labels = ids.map((id) => options.find((o) => o.value === id)?.label).filter((x): x is string => Boolean(x));
	if (!labels.length) {
		return t('common.notSet');
	}
	return labels.join(', ');
};

const reviewSummary = computed(() => {
	const z = new_shipping_zone.value;
	const conditionsSummaryLabel =
		z.conditions.length === 0
			? t('components.shippingZoneForm.noConditions')
			: z.conditions.map((c) => `${c.filter_operator} ${c.field}: ${formatConditionValues(c.values)}`).join(' · ');

	const pricingLines =
		z.shipping_method_ids.length === 0
			? undefined
			: z.shipping_method_ids.map((id) => {
					const label = methodOptions.value.find((o) => o.value === id)?.label ?? id;
					const row = z.method_pricing[id];
					const feeStr = row != null && !Number.isNaN(row.fee) ? formatCurrency(Number(row.fee), currencyCode) : t('common.notSet');
					const d = row?.estimated_days;
					const daysStr = d != null && !Number.isNaN(d) ? t('components.shippingZoneForm.reviewDaysSuffix', { days: d }) : '';
					const cutoffStr = row?.order_cutoff_time ? ` ${t('components.shippingZoneForm.reviewCutoffSuffix', { time: row.order_cutoff_time })}` : '';
					return `${label}: ${feeStr}${daysStr ? ` ${daysStr}` : ''}${cutoffStr}`;
				});

	const pricingSummaryLabel = !pricingLines?.length ? t('common.notSet') : pricingLines.join(' · ');

	const methodLabelsResolved = z.shipping_method_ids.map((id) => methodOptions.value.find((o) => o.value === id)?.label).filter((x): x is string => Boolean(x));
	const methodLabels = methodLabelsResolved.length ? methodLabelsResolved : undefined;

	return {
		code: z.code.trim(),
		description: z.description.trim(),
		rule: Number(z.rule) || 0,
		statusLabel: t(z.is_active ? 'common.active' : 'common.inactive'),
		conditionsSummaryLabel,
		pricingSummaryLabel,
		pricingLines,
		methodsLabel: methodsSummaryLabel(z.shipping_method_ids, methodOptions.value),
		methodLabels,
	};
});

const submitForm = async (event: FormSubmitEvent<Schema>) => {
	const data = event.data;
	const methods = data.shipping_method_ids.map((id) => ({
		shipping_method_id: Number(id),
		fee: data.method_pricing[id]?.fee ?? 0,
		estimated_days:
			data.method_pricing[id]?.estimated_days != null && !Number.isNaN(data.method_pricing[id]!.estimated_days!)
				? data.method_pricing[id]!.estimated_days!
				: null,
		order_cutoff_time: data.method_pricing[id]?.order_cutoff_time || null,
	}));
	const payload = {
		code: data.code.trim().toUpperCase(),
		description: data.description.trim() || undefined,
		rule: data.rule ?? 0,
		is_active: data.is_active,
		conditions: data.conditions.map((c) => ({
			filter_operator: c.filter_operator,
			field: c.field,
			values: c.values,
		})),
		methods,
		shipping_method_ids: [...data.shipping_method_ids],
	};

	const success = await zoneStore.createShippingZone(payload);

	if (success) {
		navigateTo(`/settings/shipping/zones`);
	}
};

const submit = () => {
	formRef.value?.submit();
};

defineExpose({ submit });

onMounted(async () => {
	zoneStore.resetNewShippingZone();
	try {
		const methods = await shippingMethodStore.fetchActiveShippingMethodOptions();
		methodOptions.value = methods.map((m) => ({
			label: m.description,
			value: String(m.id),
		}));
	} catch {
		methodOptions.value = [];
	}
});
</script>

<style scoped>
html {
	scroll-behavior: smooth;
}

@media (max-width: 640px) {
	.space-y-6 > * + * {
		margin-top: 1.5rem;
	}
}
</style>
