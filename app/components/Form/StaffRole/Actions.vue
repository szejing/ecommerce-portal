<template>
	<div class="w-full border-t border-default shadow-md backdrop-blur-sm">
		<div class="flex items-center justify-end gap-2 px-3 py-2 sm:px-6 md:gap-3 md:py-4">
			<UButton v-if="showDelete" color="error" variant="ghost" :label="t('common.delete')" :icon="ICONS.TRASH" :loading="deleting" class="mr-auto min-h-11" @click="emit('remove')" />
			<UButton to="/settings/roles-permissions" color="neutral" variant="outline" :label="t('common.cancel')" class="min-h-11 flex-1 justify-center md:flex-none" />
			<UButton
				v-if="showSave"
				type="submit"
				form="staff-role-form"
				color="success"
				:icon="ICONS.CHECK_ROUNDED"
				:label="label"
				:loading="loading"
				class="min-h-11 flex-1 justify-center md:flex-none"
			/>
		</div>
	</div>
</template>

<script setup lang="ts">
import { ICONS } from '~/utils/icons';

withDefaults(defineProps<{ label: string; loading: boolean; showSave?: boolean; showDelete?: boolean; deleting?: boolean }>(), {
	showSave: true,
});
const emit = defineEmits<{ remove: [] }>();
const { t } = useI18n();
</script>
