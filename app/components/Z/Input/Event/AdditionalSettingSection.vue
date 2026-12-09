<template>
	<UCard>
		<template #header><h2 class="font-semibold text-highlighted">{{ t('eventManagement.additionalSettings') }}</h2></template>
		<div class="space-y-4">
			<UFormField :label="t('eventManagement.checkoutDetails')" name="participant_policy">
				<USelect v-model="state.participant_policy" :items="policies" class="w-full sm:max-w-sm" :disabled="cancelled" />
			</UFormField>
			<UFormField :label="t('eventManagement.livestreamUrl')" name="livestream_url">
				<UInput v-model="state.livestream_url" type="url" :maxlength="2000" class="w-full sm:max-w-lg" :disabled="cancelled" />
			</UFormField>
			<USwitch v-model="state.show_joining_count" :label="t('eventManagement.showJoiningCount')" :disabled="cancelled" />
		</div>
	</UCard>
</template>

<script setup lang="ts">
import type { EventDetailsForm, EventPolicyOption } from '~/utils/event-form';

export type EventAdditionalSettingSectionState = Pick<EventDetailsForm, 'participant_policy' | 'livestream_url' | 'show_joining_count'>;

const props = withDefaults(defineProps<{
	state: EventAdditionalSettingSectionState;
	policies: EventPolicyOption[];
	cancelled?: boolean;
}>(), { cancelled: false });

const state = toRef(props, 'state');
const { t } = useI18n();
</script>
