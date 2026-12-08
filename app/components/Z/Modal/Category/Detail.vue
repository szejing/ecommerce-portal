<template>
	<UModal
		:title="t(pendingDeactivation ? 'categoryManagement.deactivateTitle' : 'components.zModal.updateCategory')"
		:close="{ onClick: () => emit('close') }"
		:ui="{
			content: 'w-full sm:max-w-[60%] md:max-w-[40%] lg:max-w-[30%]', footer: 'max-sm:px-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]',
		}"
	>
		<template #body>
			<p v-if="pendingDeactivation">{{ t('categoryManagement.deactivateMessage') }}</p>
			<UForm v-else ref="formRef" :schema="categorySchema" :state="state" class="space-y-4" @submit="onSubmit">
				<div class="w-full">
					<ZDropzone class="mt-2" :existing-images="[state.thumbnail]" @files-selected="updateThumbnail" />
				</div>

				<div class="w-full hidden">
					<ZDropzone class="mt-2" multiple :existing-images="state.images" @files-selected="updateImages" />
				</div>

				<div class="flex justify-end">
					<USwitch
						v-model="state.is_active"
						class="mt-2"
						:label="
							t('components.zModal.categoryDetail.currentStatusLabel', {
								status: state.is_active ? t('components.zModal.categoryDetail.statusActive') : t('components.zModal.categoryDetail.statusDisabled'),
							})
						"
					/>
				</div>

				<!-- *********************** General Info *********************** -->
				<ZInputProductCategoryGeneralInfo v-model:code="state.code" v-model:description="state.description" is-update />
				<!-- *********************** General Info *********************** -->

				<UFormField :label="t('components.zModal.parentCategory')">
					<ZSelectMenuCategory v-model:category="state.parent_category" :edited-code="state.code" class="w-full" />
				</UFormField>
			</UForm>
		</template>

		<template #footer>
			<div v-if="pendingDeactivation" class="flex w-full justify-between gap-2 max-sm:[&_button]:min-h-11">
				<UButton color="neutral" variant="soft" :disabled="updating" @click="pendingDeactivation = undefined">
					{{ t('common.cancel') }}
				</UButton>
				<UButton color="error" :loading="updating" @click="confirmDeactivation">
					{{ t('categoryManagement.deactivateAction') }}
				</UButton>
			</div>
			<div v-else class="flex w-full flex-wrap items-center justify-between gap-2 max-sm:[&_button]:min-h-11">
				<UButton color="error" variant="ghost" class="opacity-50 hover:opacity-100" :disabled="updating" @click="emit('close', 'delete')">{{ t('components.zModal.delete') }}</UButton>

				<div class="flex flex-wrap justify-end gap-2 sm:gap-4">
					<UButton color="neutral" variant="soft" :disabled="updating" @click="emit('close')">{{ t('common.cancel') }}</UButton>
					<UButton color="primary" variant="solid" :loading="updating" @click="submitForm">{{ t('components.zModal.update') }}</UButton>
				</div>
			</div>
		</template>
	</UModal>
</template>

<script lang="ts" setup>
import type { FormSubmitEvent } from '#ui/types';
import type { z } from 'zod';
import { UpdateCategoryValidation } from '~/utils/schema';
import type { Category } from '~/utils/types/category';
import type { CategoryUpdate } from '~/utils/types/form/category-update';

const { t } = useI18n();
const categorySchema = computed(() => UpdateCategoryValidation(t));

type Schema = z.infer<ReturnType<typeof UpdateCategoryValidation>>;

const props = defineProps<{ category: Category }>();
const emit = defineEmits<{
	update: [category: CategoryUpdate];
	close: [action?: 'delete'];
}>();

const wasActive = props.category.is_active !== false;
const originalParentCode = props.category.parent_category_code ?? props.category.parent_category?.code;
const state = reactive({
	...props.category,
	is_active: wasActive,
	parent_category: originalParentCode ? { code: originalParentCode } : null,
});
const pendingDeactivation = ref<CategoryUpdate>();

const categoryStore = useProductCategoryStore();
const { updating } = storeToRefs(categoryStore);
const newThumbnail = ref<File>();
const newImages = ref<File[]>();
const formRef = ref();

const updateThumbnail = (files: File[]) => {
	newThumbnail.value = files[0];
};

const updateImages = (files: File[]) => {
	newImages.value = files;
};

const onSubmit = (event: FormSubmitEvent<Schema>) => {
	const { description, is_active, parent_category } = event.data;
	const parentCode = parent_category?.code;
	const updates: CategoryUpdate = {
		description,
		is_active,
		parent_category: parentCode === originalParentCode ? undefined : parentCode ? { code: parentCode } : null,
		thumbnail: newThumbnail.value,
		images: newImages.value,
	};

	if (wasActive && !is_active) {
		pendingDeactivation.value = updates;
		return;
	}
	emit('update', updates);
};

const submitForm = () => {
	formRef.value?.submit();
};

const confirmDeactivation = () => {
	if (pendingDeactivation.value) emit('update', { ...pendingDeactivation.value, confirm_deactivation: true });
};
</script>
