<template>
	<ZPagePanel id="taxes-rules" :title="t('nav.taxRules')" back-to="/settings/taxes/rules">
		<div class="mobile-form-controls wrapper-grid min-w-0">
			<UCard :ui="{ header: 'max-lg:p-3', body: 'max-lg:p-3' }">
				<template #header>
					<div class="flex items-center justify-between">
						<h2>Tax Rule</h2>
						<UButton v-if="canDelete && current_tax_rule" size="sm" color="error" variant="ghost" class="max-lg:min-h-11 lg:opacity-50 lg:hover:opacity-100" :icon="ICONS.TRASH" @click="deleteTaxRule">
							{{ t('common.delete') }}
						</UButton>
					</div>
				</template>
				<FormTaxRuleUpdate
					v-if="current_tax_rule"
					:current-tax-rule="current_tax_rule"
					:read-only="!canEdit"
					@select-detail="selectDetail"
					@delete-detail="deleteDetail"
					@update="onUpdate"
				/>
				<FormTaxRuleUpdateLoading v-else />
			</UCard>
		</div>
	</ZPagePanel>
</template>

<script lang="ts" setup>
import { ZModalConfirmation, ZModalTaxRuleDetail } from '#components';
import type { TaxRule } from '~/utils/types/tax-rule';
import type { TaxRuleDetail } from '~/utils/types/tax-rule-detail';
import { ICONS } from '~/utils/icons';

const authStore = useAuthStore();
const canEdit = computed(() => authStore.canUseStaffPermission('settings.tax_rules.edit'));
const canDelete = computed(() => authStore.canUseStaffPermission('settings.tax_rules.delete'));
const taxRuleStore = useTaxRuleStore();

const current_tax_rule = ref<TaxRule | undefined>(undefined);

onMounted(async () => {
	const { code } = useRoute().params;
	const tax_rule = await taxRuleStore.getTaxRuleByCode(code as string);

	if (tax_rule) {
		current_tax_rule.value = tax_rule;
	} else {
		navigateTo('/settings/taxes/rules');
	}
});

const { t } = useI18n();
useHead({ title: () => t('pages.taxRuleDetailTitle') + (current_tax_rule.value?.code ?? '') });

const overlay = useOverlay();

const deleteTaxRule = async () => {
	const confirmModal = overlay.create(ZModalConfirmation, {
		props: {
			message: 'Are you sure you want to delete this tax rule?',
			action: 'delete',
			onConfirm: async () => {
				await taxRuleStore.deleteTaxRule(current_tax_rule.value!.code);
				confirmModal.close();
				navigateTo('/settings/taxes/rules');
			},
			onCancel: () => {
				confirmModal.close();
			},
		},
	});

	confirmModal.open();
};

const selectDetail = (detail: TaxRuleDetail | undefined) => {
	if (!canEdit.value) return;
	const detailModal = overlay.create(ZModalTaxRuleDetail, {
		props: {
			detail,
			onUpdate: async (detail: TaxRuleDetail) => {
				current_tax_rule.value!.details.push(detail);
				// await taxRuleStore.updateTaxRuleDetail(detail.tax_code);
				detailModal.close();
			},
			onDelete: async (detail: TaxRuleDetail) => {
				await deleteDetail(detail);
				detailModal.close();
				// await taxRuleStore.deleteTaxRuleDetail(detail.tax_code);
			},
			onCancel: () => {
				detailModal.close();
			},
		},
	});

	detailModal.open();
};

const deleteDetail = async (_detail: TaxRuleDetail) => {
	// current_tax_rule.value.details.splice(index, 1);
};

const onUpdate = async (updated_tax_rule: TaxRule) => {
	if (!canEdit.value) return;
	await taxRuleStore.updateTaxRule(updated_tax_rule.code, updated_tax_rule);
	navigateTo('/settings/taxes/rules');
};
</script>

<style scoped>
.wrapper-grid {
	display: grid;
	grid-template-columns: repeat(1, minmax(0, 1fr));
	gap: 1rem;
}

@media (min-width: 768px) {
	.wrapper-grid {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
}

.wrapper-stepper {
	width: 100%;
}

.side-wrapper {
	display: none;
	grid-column: span 1 / span 1;
}

@media (min-width: 640px) {
	.side-wrapper {
		display: block;
	}
}

h2 {
	color: var(--color-secondary-600);
	font-weight: 400;
}

.section-menu {
	background-color: var(--ui-bg);
	box-shadow:
		0 4px 6px -1px rgb(0 0 0 / 0.1),
		0 2px 4px -2px rgb(0 0 0 / 0.1);
	padding: 0.5rem;
	border-radius: 9999px;
	text-align: center;
	display: flex;
	justify-content: center;
	align-items: center;
	color: var(--color-secondary-600);
}
</style>
