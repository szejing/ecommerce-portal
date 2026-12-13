<template>
	<UCard>
		<template #header>
			<h2 class="font-semibold text-highlighted">{{ t('eventManagement.additionalSettings') }}</h2>
		</template>

		<div class="@container space-y-6">
			<section class="space-y-4">
				<h3 class="flex items-center gap-2 font-semibold text-highlighted">
					<UIcon name="i-lucide-clipboard-list" class="size-5 text-primary" aria-hidden="true" />
					{{ t('eventManagement.registrationDetails') }}
				</h3>
				<URadioGroup
					v-model="state.participant_policy"
					name="participant_policy"
					:legend="t('eventManagement.checkoutDetails')"
					:aria-label="t('eventManagement.checkoutDetails')"
					:items="policies"
					description-key="help"
					variant="card"
					:disabled="cancelled"
					:ui="{
						fieldset: 'grid min-w-0 gap-3 @min-[39rem]:grid-cols-2',
						legend: 'mb-2 text-sm font-medium text-highlighted',
						label: 'font-semibold text-highlighted',
						description: descriptionClass,
					}"
				/>
				<fieldset class="min-w-0">
					<legend class="mb-2 text-sm font-medium text-highlighted">{{ t('eventManagement.requiredAtCheckout') }}</legend>
					<div class="grid gap-3 @min-[39rem]:grid-cols-3">
						<UCheckbox
							v-for="option in requirements"
							:key="option.field"
							v-model="state[option.field]"
							variant="card"
							indicator="end"
							:label="t(option.label)"
							:description="t(option.description)"
							:disabled="cancelled"
							class="min-w-0 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary motion-reduce:transition-none"
							:class="cancelled ? 'cursor-not-allowed' : 'cursor-pointer'"
							:ui="{ wrapper: 'min-w-0', label: 'font-semibold text-highlighted', description: descriptionClass }"
						>
							<template #label="{ label }">
								<span class="flex items-center gap-2 @min-[39rem]:flex-col @min-[39rem]:items-start">
									<UIcon :name="option.icon" class="size-5 shrink-0" :class="state[option.field] ? 'text-primary' : 'text-muted'" aria-hidden="true" />
									{{ label }}
								</span>
							</template>
						</UCheckbox>
					</div>
				</fieldset>
			</section>

			<section class="space-y-4 border-t border-default pt-6">
				<h3 class="flex items-center gap-2 font-semibold text-highlighted">
					<UIcon name="i-lucide-store" class="size-5 text-primary" aria-hidden="true" />
					{{ t('eventManagement.storefrontDisplay') }}
				</h3>
				<UFormField :label="t('eventManagement.livestreamUrl')" name="livestream_url" :ui="{ help: 'mt-2' }">
					<UInput
						v-model="state.livestream_url"
						type="url"
						class="w-full"
						maxlength="2000"
						:placeholder="t('eventManagement.livestreamUrlPlaceholder')"
						:disabled="cancelled"
					/>
					<template #help>
						<p :class="descriptionClass">{{ t('eventManagement.livestreamUrlHelp') }}</p>
					</template>
				</UFormField>
				<USwitch
					v-model="state.show_joining_count"
					:label="t('eventManagement.showJoiningCount')"
					:description="t('eventManagement.joiningCountHelp')"
					:disabled="cancelled"
					class="min-h-11 items-center"
					:ui="{ description: descriptionClass }"
				/>
			</section>
		</div>
	</UCard>
</template>

<script setup lang="ts">
import type { EventDetailsForm, EventPolicyOption } from '~/utils/event-form';

export type EventAdditionalSettingSectionState = Pick<
	EventDetailsForm,
	| 'participant_policy'
	| 'livestream_url'
	| 'show_joining_count'
	| 'require_license_photo'
	| 'require_ic_no'
	| 'require_vehicle'
>;

const props = withDefaults(defineProps<{
	state: EventAdditionalSettingSectionState;
	policies: EventPolicyOption[];
	cancelled?: boolean;
}>(), { cancelled: false });

const descriptionClass = 'mt-1 text-[0.8125rem] leading-5 font-normal text-toned text-pretty';

const requirements = [
	{ field: 'require_license_photo', icon: 'i-lucide-id-card', label: 'eventManagement.requireLicensePhoto', description: 'eventManagement.licensePhotoHelp' },
	{ field: 'require_ic_no', icon: 'i-lucide-book-user', label: 'eventManagement.requireIcNo', description: 'eventManagement.identityDocumentHelp' },
	{ field: 'require_vehicle', icon: 'i-lucide-car', label: 'eventManagement.requireVehicle', description: 'eventManagement.vehicleInfoHelp' },
] as const;

const state = toRef(props, 'state');
const { t } = useI18n();
</script>
