<template>
	<UForm :schema="categorySchema" :state="new_category" class="space-y-6" @submit="onSubmit">
		<div class="space-y-6">
			<!-- Thumbnail Upload Section -->
			<div class="space-y-2">
				<h3 class="text-lg font-semibold text-gray-900 dark:text-white">{{ t('components.productForm.categoryThumbnail') }}</h3>
				<ZDropzone @files-selected="updateThumbnail" />
			</div>

			<!-- *********************** General Info *********************** -->
			<div class="space-y-2">
				<h3 class="text-lg font-semibold text-gray-900 dark:text-white">{{ t('components.productForm.generalInformation') }}</h3>
				<p class="text-sm text-neutral-400">
					{{ t('components.productForm.categoryGeneralDesc') }}
				</p>
				<ZInputProductCategoryGeneralInfo v-model:code="new_category.code" v-model:description="new_category.description" />
			</div>
			<!-- *********************** General Info *********************** -->

			<UFormField :label="t('components.productForm.parentCategory')">
				<ZSelectMenuCategory v-model:category="new_category.parent_category" class="w-full sm:w-1/2" />
			</UFormField>
		</div>

		<!-- Submit Button -->
		<div class="flex justify-center pt-4">
			<UButton color="success" size="md" :loading="adding" type="submit">
				<UIcon :name="ICONS.CHECK_ROUNDED" class="w-4 h-4" />
				<span class="text-sm">{{ t('pages.createCategory') }}</span>
			</UButton>
		</div>
	</UForm>
</template>

<script lang="ts" setup>
import type { FormSubmitEvent } from '#ui/types';
import type { z } from 'zod';
import { CreateCategoryValidation } from '~/utils/schema';
import { ICONS } from '~/utils/icons';

const { t } = useI18n();
const categorySchema = computed(() => CreateCategoryValidation(t));

type Schema = z.infer<ReturnType<typeof CreateCategoryValidation>>;

const categoryStore = useProductCategoryStore();
const { adding, new_category } = storeToRefs(categoryStore);

onMounted(() => {
	categoryStore.resetNewCategory();
	void categoryStore.getCategoriesForTree();
});

const updateThumbnail = (files: File[]) => {
	new_category.value.thumbnail = files[0];
};

const onSubmit = async (event: FormSubmitEvent<Schema>) => {
	const { code, description, is_internal, is_active, parent_category } = event.data;

	new_category.value.code = code;
	new_category.value.description = description;
	new_category.value.is_internal = is_internal;
	new_category.value.is_active = is_active;

	new_category.value.parent_category = parent_category?.code ? { code: parent_category.code } : null;

	const success = await categoryStore.createCategory();

	if (success) {
		useRouter().back();
	}
};
</script>

<style scoped></style>
