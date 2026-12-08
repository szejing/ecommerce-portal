<template>
	<UCard>
		<template #header><h2 class="font-semibold text-highlighted">{{ t('eventManagement.additionalSettings') }}</h2></template>
		<UFormField :label="t('eventManagement.checkoutDetails')" name="participant_policy">
			<USelect v-model="state.participant_policy" :items="policies" class="w-full sm:max-w-sm" :disabled="cancelled" />
		</UFormField>
	</UCard>
</template>

<script setup lang="ts">
import type { EventDetailsForm, EventPolicyOption } from '~/utils/event-form';

export type EventAdditionalSettingSectionState = Pick<EventDetailsForm, 'participant_policy'>;

const props = withDefaults(defineProps<{
	state: EventAdditionalSettingSectionState;
	policies: EventPolicyOption[];
	cancelled?: boolean;
}>(), { cancelled: false });

const state = toRef(props, 'state');
const { t } = useI18n();
</script>
