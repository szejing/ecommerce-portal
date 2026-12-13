<template>
	<ZPagePanel id="vouchers-edit" :title="`${t('pages.editVoucher')} #${voucher?.code ?? code}`" :back-to="listBackPath" grow>
		<div class="container w-full mx-auto">
			<FormVoucherUpdateLoading v-if="isLoading" />
			<FormVoucherUpdate v-else-if="voucher && canView" :read-only="!canEdit" ref="formRef" v-model:dirty="formDirty" :voucher="voucher" />
		</div>

		<template #footer>
			<div v-if="voucher && canView && (canEdit || canDelete)" class="w-full backdrop-blur-sm border-t border-neutral-200 dark:border-neutral-800 shadow-md z-50">
				<div class="mx-auto px-3 py-2 sm:px-6 md:py-4">
					<div class="hidden md:flex justify-between items-center gap-3">
						<UButton v-if="canDelete" color="error" variant="ghost" size="lg" :loading="saving" @click="deleteVoucher">
							<UIcon :name="ICONS.TRASH" />
							{{ t('common.delete') }}
						</UButton>

						<div class="flex gap-3" :class="{ 'ml-auto': !canDelete }">
							<UButton color="neutral" variant="outline" size="lg" @click="cancel">{{ t('common.cancel') }}</UButton>

							<UButton v-if="canEdit" color="success" variant="solid" size="lg" :loading="saving" @click="saveVoucher">
								<UIcon :name="ICONS.CHECK_ROUNDED" />
								{{ t('components.voucherForm.updateVoucher') }}
							</UButton>
						</div>
					</div>

					<div class="flex flex-wrap gap-2 md:hidden">
						<UButton v-if="canDelete" color="error" variant="ghost" class="justify-center" :loading="saving" @click="deleteVoucher">
							{{ t('common.delete') }}
						</UButton>
						<UButton color="neutral" variant="outline" class="justify-center" @click="cancel">
							{{ t('common.cancel') }}
						</UButton>
						<UButton v-if="canEdit" color="success" class="flex-1 justify-center" :loading="saving" @click="saveVoucher">
							{{ t('components.voucherForm.updateVoucher') }}
						</UButton>
					</div>
				</div>
			</div>
		</template>
	</ZPagePanel>
</template>

<script lang="ts" setup>
import { ZModalConfirmation } from '#components';
import { ICONS } from '~/utils/icons';
import { AllocationType } from 'yeppi-common';
import { voucherListingPathForAllocation } from '~/utils/voucher/create-type';

const route = useRoute();
const code = computed(() => String(route.params.code));

const overlay = useOverlay();
const voucherStore = useVoucherStore();
const { updating, current_voucher } = storeToRefs(voucherStore);
const authStore = useAuthStore();
const voucher = computed(() => current_voucher.value?.code === code.value ? current_voucher.value : undefined);
const permission = computed(() => voucher.value?.discount?.allocation === AllocationType.ITEM ? 'marketing.product_vouchers' : 'marketing.shop_vouchers');
const canView = computed(() => authStore.canUseStaffPermission(`${permission.value}.view`));
const canEdit = computed(() => authStore.canUseStaffPermission(`${permission.value}.edit`));
const canDelete = computed(() => authStore.canUseStaffPermission(`${permission.value}.delete`));
const saving = computed(() => updating.value);
const formRef = ref<{ submit: () => void } | null>(null);
const formDirty = ref(false);
const skipLeaveGuard = ref(false);
const isDirty = computed(() => formDirty.value && !skipLeaveGuard.value);

const isLoading = ref(!voucher.value);

const { t } = useI18n();
useHead({ title: () => `${t('pages.editVoucher')} #${voucher.value?.code ?? code.value}` });

const listBackPath = computed(() => {
	if (voucher.value && canView.value) {
		return voucherListingPathForAllocation(voucher.value.discount?.allocation ?? AllocationType.BILL);
	}
	return authStore.canUseStaffPermission('marketing.shop_vouchers.view') ? '/marketing/vouchers/shop' : '/marketing/vouchers/product';
});

useLeavePageGuard(isDirty, {
	onLeave: () => {
		current_voucher.value = undefined;
	},
});

watch(code, async (requestedCode) => {
	if (!voucher.value) {
		isLoading.value = true;
		const result = await voucherStore.getVoucherByCode(requestedCode);
		if (requestedCode !== code.value) return;
		current_voucher.value = result;
	}
	isLoading.value = false;
	if (!voucher.value || !canView.value) await navigateTo(listBackPath.value);
}, { immediate: true });

const saveVoucher = () => {
	if (canView.value && canEdit.value) formRef.value?.submit();
};

const cancel = () => {
	useRouter().back();
};

const deleteVoucher = async () => {
	if (!voucher.value || !canView.value || !canDelete.value) return;
	const voucherCode = voucher.value.code;
	const confirmModal = overlay.create(ZModalConfirmation, {
		props: {
			message: t('pages.confirmDeleteVoucher'),
			action: 'delete',
			onConfirm: async () => {
				skipLeaveGuard.value = true;
				await voucherStore.deleteVoucher(voucherCode);
				confirmModal.close();
				navigateTo(listBackPath.value);
			},
			onCancel: () => {
				confirmModal.close();
			},
		},
	});

	confirmModal.open();
};
</script>

<style scoped></style>
