<template>
	<div>
		<UForm :disabled="readOnly" :schema="taxRuleSchema" :state="current_tax_rule" class="space-y-4" @submit="onSubmit">
			<!-- *********************** General Info *********************** -->
			<ZInputTaxRuleGeneralInfo v-model:code="current_tax_rule.code" v-model:description="current_tax_rule.description" is-update />

			<!-- *********************** Details *********************** -->

			<div class="mt-4 flex flex-wrap items-center justify-between gap-2 lg:mt-6">
				<h3 class="text-sm font-medium text-neutral-700 dark:text-neutral-300">{{ t('components.taxForm.taxRuleDetails') }}</h3>
				<UButton v-if="!readOnly" size="sm" color="success" variant="ghost" class="max-lg:min-h-11" @click="emits('select-detail', undefined)">{{ t('components.taxForm.addRuleDetail') }}</UButton>
			</div>

			<div v-if="current_tax_rule.details && current_tax_rule.details.length > 0" class="space-y-3 mt-4">
				<div class="space-y-2">
					<div
						v-for="(detail, index) in current_tax_rule.details"
						:key="index"
						class="flex items-center justify-between p-3 bg-neutral-50 dark:bg-neutral-800 rounded-lg"
					>
						<component :is="readOnly ? 'div' : 'button'" :type="readOnly ? undefined : 'button'" class="min-h-11 min-w-0 flex-1 rounded text-start focus-visible:outline-2 focus-visible:outline-primary" @click="!readOnly && emits('select-detail', detail)">
							<span class="flex flex-wrap items-center gap-x-4 gap-y-1">
								<span class="text-sm font-medium text-neutral-900 dark:text-white wrap-anywhere">
									{{ detail.tax_code ?? detail.tax?.code ?? t('components.taxForm.noTaxCode') }}
								</span>

								<UBadge v-if="detail.tax_condition?.amount_type" :label="`${detail.tax_condition.amount_type}`" size="xs" color="info" variant="soft" />
								<UBadge v-if="detail.tax_condition?.rate" :label="`${detail.tax_condition.rate}%`" size="xs" color="success" variant="soft" />
								<UBadge
									v-if="detail.tax_condition?.min_amount"
									:label="t('components.taxForm.minAmount', { amount: detail.tax_condition.min_amount })"
									size="xs"
									color="neutral"
									variant="soft"
								/>
							</span>
							<span class="block text-xs text-neutral-500 dark:text-neutral-400 wrap-anywhere">
								{{ detail.description || t('components.taxForm.noDescription') }}
							</span>
							<span class="flex flex-wrap items-center gap-2">
								<span v-if="detail.tax_condition?.starts_at" class="block text-xs text-neutral-500 dark:text-neutral-400 wrap-anywhere">
									{{ t('components.taxForm.startsAt') }}: {{ getFormattedDate(detail.tax_condition?.starts_at, 'dd MMM yyyy') }}
								</span>
								<span v-if="detail.tax_condition?.ends_at" class="block text-xs text-neutral-500 dark:text-neutral-400 wrap-anywhere">
									{{ t('components.taxForm.endsAt') }}: {{ getFormattedDate(detail.tax_condition?.ends_at, 'dd MMM yyyy') }}
								</span>
							</span>
						</component>
						<UButton v-if="!readOnly" icon="i-heroicons-trash" size="xs" color="error" variant="ghost" class="shrink-0 max-lg:min-h-11 max-lg:min-w-11 max-lg:justify-center" :aria-label="t('common.delete')" @click.stop="deleteDetail(index)" />
					</div>
				</div>
			</div>

			<!-- Empty state when no details -->
			<div v-else class="text-center py-8 bg-neutral-50 dark:bg-neutral-800 rounded-lg mt-4">
				<div class="max-w-sm mx-auto">
					<h3 class="mt-2 text-sm font-medium text-neutral-900 dark:text-neutral-100">{{ t('components.taxForm.noTaxRuleDetails') }}</h3>
					<p class="mt-1 text-sm text-neutral-500 dark:text-neutral-400">{{ t('components.taxForm.noTaxRuleDetailsDesc') }}</p>
				</div>
			</div>
			<!-- *********************** Details *********************** -->

			<!-- *********************** General Info *********************** -->
			<div v-if="!readOnly" class="flex-center text-center mt-3">
				<UButton size="md" color="success" variant="solid" type="submit" class="max-lg:min-h-11" block :loading="updating">{{ t('components.taxForm.update') }}</UButton>
			</div>
		</UForm>
	</div>
</template>

<script lang="ts" setup>
import type { FormSubmitEvent } from '#ui/types';
import type { z } from 'zod';
import type { AmountType } from 'yeppi-common';
import { getFormattedDate } from 'yeppi-common';
import { UpdateTaxRuleValidation } from '~/utils/schema';
import type { TaxRule } from '~/utils/types/tax-rule';

const { t } = useI18n();
const taxRuleSchema = computed(() => UpdateTaxRuleValidation(t));

type Schema = z.output<ReturnType<typeof UpdateTaxRuleValidation>>;

const taxRuleStore = useTaxRuleStore();
const { updating } = storeToRefs(taxRuleStore);

onMounted(() => {
	updating.value = false;
});

const props = defineProps<{
	readOnly?: boolean;
	currentTaxRule: TaxRule;
}>();

const current_tax_rule = computed(() => {
	return {
		...props.currentTaxRule,
		details: props.currentTaxRule.details.map((detail) => ({
			...detail,
			tax_code: detail.tax?.code ?? undefined,
			tax_condition: {
				...detail.tax_condition,
				id: 1,
				starts_at: detail.tax_condition?.starts_at ? new Date(detail.tax_condition?.starts_at) : null,
				ends_at: detail.tax_condition?.ends_at ? new Date(detail.tax_condition?.ends_at) : null,
			},
		})),
	};
});

const emits = defineEmits(['select-detail', 'delete-detail', 'update']);

const deleteDetail = (index: number) => {
	// current_tax_rule.value.details.splice(index, 1);
	emits('delete-detail', index);
};

const onSubmit = async (event: FormSubmitEvent<Schema>) => {
	const { description, details } = event.data;

	emits('update', {
		code: current_tax_rule.value.code,
		description,
		details: details.map((detail) => ({
			id: detail.id,
			description: detail.description,
			tax_code: detail.tax_code ?? undefined,
			tax_condition: {
				id: detail.tax_condition?.id ?? 0,
				tax_code: detail.tax_code ?? undefined,
				starts_at: detail.tax_condition?.starts_at ? new Date(detail.tax_condition?.starts_at) : undefined,
				ends_at: detail.tax_condition?.ends_at ? new Date(detail.tax_condition?.ends_at) : undefined,
				amount_type: detail.tax_condition?.amount_type as AmountType,
				rate: detail.tax_condition?.rate ?? 0,
				min_amount: detail.tax_condition?.min_amount ?? 0,
				max_amount: detail.tax_condition?.max_amount ?? 0,
				filters: [],
			},
		})),
	});
};
</script>

<style scoped></style>
