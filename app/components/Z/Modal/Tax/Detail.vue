<template>
	<UModal :title="t('components.zModal.updateTax')" :ui="{ content: 'w-full sm:max-w-[60%] md:max-w-[40%] lg:max-w-[30%]' }">
		<template #body>
			<UForm :disabled="!canEdit" ref="form" :schema="taxSchema" :state="state.tax" class="mobile-form-controls space-y-4" @submit="onSubmit">
				<!-- *********************** General Info *********************** -->
				<ZInputTaxGeneralInfo
					v-model:code="state.tax.code"
					v-model:description="state.tax.description"
					v-model:is-inclusive="state.tax.is_inclusive"
					v-model:is-active="state.tax.is_active"
					is-update
				/>
			</UForm>
		</template>

		<template #footer>
			<div class="flex w-full flex-wrap items-center justify-between gap-2 max-lg:[&_button]:min-h-11">
				<UButton v-if="canDelete" color="error" variant="ghost" class="opacity-50 hover:opacity-100" @click="onDelete">
					{{ t('components.zModal.delete') }}
				</UButton>

				<div class="flex flex-wrap justify-end gap-2 lg:gap-4">
					<UButton color="neutral" variant="soft" @click="onCancel">
						{{ t('common.cancel') }}
					</UButton>
					<UButton v-if="canEdit" color="primary" variant="solid" :loading="updating" @click="form.submit()">
						{{ t('components.zModal.update') }}
					</UButton>
				</div>
			</div>
		</template>
	</UModal>
</template>

<script lang="ts" setup>
import type { FormSubmitEvent } from '#ui/types';
import type { z } from 'zod';
import { UpdateTaxValidation } from '~/utils/schema';
import type { Tax } from '~/utils/types/tax';

const authStore = useAuthStore();
const canEdit = computed(() => authStore.canUseStaffPermission('settings.tax_codes.edit'));
const canDelete = computed(() => authStore.canUseStaffPermission('settings.tax_codes.delete'));
const { t } = useI18n();
const taxSchema = computed(() => UpdateTaxValidation(t));

type Schema = z.output<ReturnType<typeof UpdateTaxValidation>>;

const props = defineProps({
	tax: {
		type: Object as PropType<Tax> | undefined,
		required: true,
	},
});
const emit = defineEmits(['update', 'delete', 'cancel']);

const form = ref();

const state = reactive({
	tax: {
		code: props.tax.code,
		description: props.tax.description,
		is_inclusive: props.tax.is_inclusive,
		is_active: props.tax.is_active,
	},
});

const taxStore = useTaxStore();
const { updating } = storeToRefs(taxStore);

const onSubmit = async (event: FormSubmitEvent<Schema>) => {
	if (!canEdit.value) return;
	emit('update', event.data);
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
