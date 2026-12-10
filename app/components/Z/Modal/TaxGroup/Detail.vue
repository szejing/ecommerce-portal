<template>
	<UModal
		:title="t('components.zModal.updateTaxGroup')"
		:ui="{
			content: 'w-full sm:max-w-[60%] md:max-w-[40%] lg:max-w-[30%]',
		}"
	>
		<template #body>
			<UForm :disabled="!canEdit" :id="formId" :schema="taxGroupSchema" :state="state.tax" class="mobile-form-controls space-y-4" @submit="onSubmit">
				<ZInputTaxGroupGeneralInfo v-model:code="state.tax.code" v-model:description="state.tax.description" v-model:taxes="state.tax.taxes" is-update />
			</UForm>
		</template>

		<template #footer>
			<div class="flex w-full flex-wrap items-center justify-between gap-2 max-lg:[&_button]:min-h-11">
				<UButton v-if="canDelete" color="error" variant="ghost" class="opacity-50 hover:opacity-100" @click="onDelete">{{ t('components.zModal.delete') }}</UButton>

				<div class="flex flex-wrap justify-end gap-2 lg:gap-4">
					<UButton color="neutral" variant="soft" @click="onCancel">{{ t('common.cancel') }}</UButton>
					<UButton v-if="canEdit" color="primary" variant="solid" :loading="updating" type="submit" :form="formId">{{ t('components.zModal.update') }}</UButton>
				</div>
			</div>
		</template>
	</UModal>
</template>

<script lang="ts" setup>
import type { FormSubmitEvent } from '#ui/types';
import type { z } from 'zod';
import { UpdateTaxGroupValidation } from '~/utils/schema';
import type { TaxGroup } from '~/utils/types/tax-group';

const authStore = useAuthStore();
const canEdit = computed(() => authStore.canUseStaffPermission('settings.tax_codes.edit'));
const canDelete = computed(() => authStore.canUseStaffPermission('settings.tax_codes.delete'));
const { t } = useI18n();
const formId = useId();
const taxGroupSchema = computed(() => UpdateTaxGroupValidation(t));

type Schema = z.output<ReturnType<typeof UpdateTaxGroupValidation>>;

const props = defineProps({
	taxGroup: {
		type: Object as PropType<TaxGroup> | undefined,
		required: true,
	},
});
const emit = defineEmits(['update', 'delete', 'cancel']);

const state = reactive({
	tax: {
		code: props.taxGroup.code,
		description: props.taxGroup.description,
		taxes: props.taxGroup.taxes,
	},
});

const taxGroupStore = useTaxGroupStore();
const { updating } = storeToRefs(taxGroupStore);

const onSubmit = async (event: FormSubmitEvent<Schema>) => {
	if (!canEdit.value) return;
	const { description, taxes } = event.data;

	emit('update', { description, taxes: taxes ?? [] });
};

const onDelete = () => {
	if (!canDelete.value) return;
	emit('delete');
};

const onCancel = () => {
	emit('cancel');
};
</script>

<style scoped></style>
