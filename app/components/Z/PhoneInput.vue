<template>
	<div class="flex gap-2">
		<component :is="dialCodeLabel ? UFormField : 'div'" v-bind="dialCodeLabel ? { name: 'dial_code' } : { class: 'contents' }">
			<USelectMenu
				:model-value="dialCode"
				:aria-label="dialCodeLabel"
				:items="dialCodeOptions"
				value-key="value"
				:filter-fields="['country', 'value']"
				class="w-24 shrink-0"
				:search-input="{
					placeholder: 'Search...',
					icon: 'i-lucide-search',
				}"
				@update:model-value="(v: string | undefined) => emit('update:dialCode', v ?? '')"
			>
				<template #default="{ modelValue }">
					<span class="text-sm">{{ dialCodeOptions.find((d) => d.value === modelValue)?.flag ?? '' }}</span>
					<span class="text-sm">{{ modelValue ?? (dialCodeLabel ? '—' : '') }}</span>
				</template>

				<template #item="{ item }">
					<div class="flex items-center gap-2">
						<span class="text-sm">{{ item.flag }}</span>
						<span class="text-sm">{{ item.country }} ({{ item.value }})</span>
					</div>
				</template>
			</USelectMenu>
		</component>
		<UInput v-bind="phoneInput" :model-value="phoneNo" :placeholder="placeholder" class="min-w-0 flex-1" @update:model-value="(v: string) => emit('update:phoneNo', v)" />
	</div>
</template>

<script lang="ts" setup>
import { UFormField } from '#components';
import type { InputProps } from '#ui/types';
import { DIAL_CODES } from '~/utils/data/dial-codes';

defineProps<{
	dialCode?: string | undefined;
	dialCodeLabel?: string;
	phoneNo?: string | undefined;
	phoneInput?: Pick<InputProps, 'type' | 'leadingIcon' | 'trailingIcon'> & { autocomplete?: string };
	placeholder?: string;
}>();

const emit = defineEmits<{
	'update:dialCode': [value: string];
	'update:phoneNo': [value: string];
}>();

const dialCodeOptions = DIAL_CODES;
</script>
