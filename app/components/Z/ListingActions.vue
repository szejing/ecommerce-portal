<template>
	<div class="flex min-w-0 flex-wrap items-center justify-between gap-2 lg:hidden">
		<p v-if="summary" role="status" class="min-w-0 text-sm text-muted">{{ summary }}</p>
		<UDrawer
			v-if="exportEnabled || pageSize !== undefined || $slots.more"
			v-model:open="moreOpen"
			:title="t('productMobileListing.more')"
			:close="{ class: 'min-h-11 min-w-11 justify-center' }"
		>
			<UButton color="neutral" variant="ghost" icon="i-lucide-ellipsis" :label="t('productMobileListing.more')" class="ms-auto min-h-11" />
			<template #body>
				<div class="space-y-4 pb-[env(safe-area-inset-bottom)]">
					<div v-if="exportEnabled" class="space-y-1">
						<UButton
							block
							color="neutral"
							variant="outline"
							icon="i-lucide-download"
							:label="exportLabel || t('portalMobile.exportCsv')"
							:loading="exporting"
							:disabled="exportDisabled || exporting"
							:aria-describedby="exportHint ? hintId : undefined"
							class="min-h-11 justify-start"
							@click="selectExport"
						/>
						<p v-if="exportHint" :id="hintId" class="text-sm text-muted">{{ exportHint }}</p>
					</div>
					<UFormField v-if="pageSize !== undefined" :label="t('catalogMobile.rowsPerPage')">
						<USelect
							:model-value="pageSize"
							:items="pageSizeOptions"
							:aria-label="t('catalogMobile.rowsPerPage')"
							:disabled="loading"
							class="min-h-11 w-full"
							@update:model-value="emit('update:pageSize', $event)"
						/>
					</UFormField>
					<slot name="more" />
				</div>
			</template>
		</UDrawer>
	</div>
</template>

<script setup lang="ts">
import { options_page_size } from '~/utils/options';

withDefaults(defineProps<{
	summary?: string;
	pageSize?: number;
	pageSizeOptions?: number[];
	loading?: boolean;
	exportEnabled?: boolean;
	exporting?: boolean;
	exportDisabled?: boolean;
	exportLabel?: string;
	exportHint?: string;
}>(), { pageSizeOptions: () => options_page_size });

const emit = defineEmits<{ export: []; 'update:pageSize': [size: number] }>();
const { t } = useI18n();
const hintId = useId();
const moreOpen = ref(false);

function selectExport() {
	moreOpen.value = false;
	emit('export');
}
</script>
