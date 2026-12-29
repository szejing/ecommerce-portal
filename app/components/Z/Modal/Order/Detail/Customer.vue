<template>
	<UModal :title="t('components.zModal.updateCustomer')" :ui="{ content: 'w-full sm:max-w-lg' }" :dismissible="!isLoading" :close="!isLoading">
		<template #body>
			<UForm id="update-order-customer" ref="form" :schema="customerSchema" :state="formState" :disabled="isLoading" @submit="onSubmit">
				<ZInputOrderDetailCustomer
					v-model:name="draft.name"
					v-model:email-address="draft.email_address"
					v-model:dial-code="draft.dial_code"
					v-model:phone-no="draft.phone_no"
					v-model:shipping-address="draft.shipping_address"
					v-model:billing-address="draft.billing_address"
				/>
			</UForm>
		</template>

		<template #footer>
			<div class="flex w-full justify-end gap-3">
				<UButton color="neutral" variant="soft" :disabled="isLoading" @click="emit('cancel')">{{ t('common.cancel') }}</UButton>
				<UButton color="primary" variant="solid" type="submit" form="update-order-customer" :loading="isLoading">
					{{ t('components.zModal.update') }}
				</UButton>
			</div>
		</template>
	</UModal>
</template>

<script lang="ts" setup>
import type { FormSubmitEvent } from '#ui/types';
import type { z } from 'zod';
import type { AddressModel, CustomerModel } from '~/utils/models/customer.model';
import { UpdateOrderCustomerValidation } from '~/utils/schema';
import { failedNotification, successNotification } from '~/stores/AppUi/AppUi';
import { DIAL_CODES } from '~/utils/data/dial-codes';

const { t } = useI18n();
const customerSchema = computed(() => UpdateOrderCustomerValidation(t));

type Schema = z.infer<ReturnType<typeof UpdateOrderCustomerValidation>>;

const form = useTemplateRef('form');
const orderStore = useOrderStore();
const isLoading = ref(false);

const props = defineProps<{
	orderNo: string;
	customer: CustomerModel;
	showAddresses: boolean;
	isDraftActive: () => boolean;
}>();
const emit = defineEmits<{ update: []; cancel: [] }>();
const original = props.customer;
const originalDialCode = DIAL_CODES.find(({ value }) => value === original.dial_code || value.slice(1) === original.dial_code)?.value;
const draft = reactive({
	name: original.name,
	email_address: original.email_address,
	phone_no: original.phone_no,
	dial_code: originalDialCode,
	shipping_address: props.showAddresses && original.shipping_address ? { ...original.shipping_address } : undefined,
	billing_address: props.showAddresses && original.billing_address ? { ...original.billing_address } : undefined,
});

function editedAddress(address: AddressModel | undefined, originalAddress: AddressModel | undefined) {
	if (!address) return undefined;
	const fields = new Set([...Object.keys(address), ...Object.keys(originalAddress ?? {})]) as Set<keyof AddressModel>;
	if (![...fields].some((key) => (address[key] ?? '') !== (originalAddress?.[key] ?? ''))) return undefined;
	return {
		...address,
		// An omitted line is unchanged on the server; explicitly clear a line removed by the draft.
		address2: address.address2 ?? (originalAddress?.address2 ? '' : undefined),
		address3: address.address3 ?? (originalAddress?.address3 ? '' : undefined),
	};
}

// Validate only edited addresses, so an incomplete legacy snapshot cannot block a contact edit.
const formState = computed(() => {
	const shipping = editedAddress(draft.shipping_address, original.shipping_address);
	const billing = editedAddress(draft.billing_address, original.billing_address);
	return {
		customer_no: original.customer_no,
		name: draft.name,
		email_address: draft.email_address,
		phone_no: draft.phone_no,
		...(draft.dial_code && draft.dial_code !== originalDialCode ? { dial_code: draft.dial_code.slice(1) } : {}),
		...(shipping ? { shipping_address: shipping } : {}),
		...(billing ? { billing_address: billing } : {}),
	};
});

const onSubmit = async (event: FormSubmitEvent<Schema>) => {
	if (isLoading.value || !props.isDraftActive()) return;
	isLoading.value = true;
	try {
		const outcome = await orderStore.updateCustomer(props.orderNo, event.data);
		if (!props.isDraftActive()) return;
		if (outcome.status === 'completed') {
			successNotification(t('orderHistory.notifications.customerUpdated'));
			emit('update');
		} else if (outcome.status === 'failed' && outcome.failure.field) {
			form.value?.setErrors([{ name: outcome.failure.field, message: outcome.failure.message }]);
		} else {
			failedNotification(outcome.status === 'failed' ? outcome.failure.message : t('pages.orderNotFound', { orderNo: props.orderNo }));
		}
	} finally {
		isLoading.value = false;
	}
};
</script>
