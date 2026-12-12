<template>
	<div class="@container">
		<div class="grid gap-4 @3xl:grid-cols-2 @3xl:items-start">
			<section :aria-labelledby="bookingHeadingId" class="min-w-0 rounded-xl border border-default bg-default">
				<div class="flex items-center gap-2.5 border-b border-default px-4 py-3 sm:px-5">
					<UIcon name="i-lucide-calendar-check" class="size-5 shrink-0 text-muted" aria-hidden="true" />
					<h4 :id="bookingHeadingId" class="font-semibold text-highlighted">{{ t('components.zInput.serviceBooking') }}</h4>
				</div>

				<div class="space-y-4 p-4 sm:p-5">
					<USwitch
						:model-value="prodMetadata.requires_booking"
						name="requires_booking"
						:label="t('components.zInput.requiresBooking')"
						:description="t('components.zInput.requiresBookingHelp')"
						class="rounded-lg bg-elevated/50 p-3"
						@update:model-value="updateRequiresBooking"
					/>

					<div role="group" :aria-labelledby="depositHeadingId" class="space-y-3">
						<h5 :id="depositHeadingId" class="text-sm font-semibold text-highlighted">{{ t('components.zInput.appointmentDeposit') }}</h5>
						<USwitch
							:model-value="usesStoreDeposit"
							:label="t('components.zInput.appointmentDepositInherit')"
							:description="usesStoreDeposit ? t('components.zInput.appointmentDepositInheritHelp') : undefined"
							class="rounded-lg bg-elevated/50 p-3"
							@update:model-value="setStoreDeposit"
						/>
						<UFormField
							v-if="!usesStoreDeposit"
							:label="t('components.zInput.appointmentDepositAmount')"
							:help="t('components.zInput.appointmentDepositDesc')"
						>
							<UInput
								:model-value="depositInputText"
								type="number"
								inputmode="decimal"
								:min="0"
								:step="0.01"
								data-testid="appointment-deposit-amt"
								class="w-full"
								:ui="{ base: 'min-h-11' }"
								@update:model-value="onDepositInput"
								@blur="depositDraft = null"
							/>
						</UFormField>
					</div>

					<div v-if="prodMetadata.requires_booking && canManageStaffRoles" class="border-t border-default pt-4">
						<ZInputProductStaffBooking
							:model-value="prodMetadata.staff_booking"
							@update:model-value="(value) => emitResolvedMetadata({ ...prodMetadata, staff_booking: value })"
						/>
					</div>
				</div>
			</section>

			<section :aria-labelledby="availabilityHeadingId" class="@container min-w-0 rounded-xl border border-default bg-default">
				<div class="flex items-center gap-2.5 border-b border-default px-4 py-3 sm:px-5">
					<UIcon name="i-lucide-clock" class="size-5 shrink-0 text-muted" aria-hidden="true" />
					<h4 :id="availabilityHeadingId" class="font-semibold text-highlighted">{{ t('components.zInput.serviceAvailability') }}</h4>
				</div>

				<div class="space-y-4 p-4 sm:p-5">
					<USwitch
						:model-value="followOperationHour"
						name="follow_operation_hour"
						:label="t('components.zInput.followOperationHour')"
						class="min-h-11 items-center rounded-lg bg-elevated/50 px-3 py-2"
						@update:model-value="updateFollowOperationHour"
					/>

					<div v-if="followOperationHour" class="flex items-center gap-2 px-3 text-sm">
						<UIcon
							:name="merchantStartTime && merchantEndTime ? 'i-lucide-clock' : 'i-lucide-info'"
							class="size-4 shrink-0 text-muted"
							aria-hidden="true"
						/>
						<p v-if="merchantStartTime && merchantEndTime" class="font-medium tabular-nums text-highlighted">
							{{ merchantStartTime }} – {{ merchantEndTime }}
						</p>
						<p v-else class="text-muted">{{ t('components.zInput.merchantHoursNotSet') }}</p>
					</div>

					<UFormField :label="t('components.zInput.duration')">
						<ZSelectMenuDuration
							:duration="prodMetadata.duration"
							variant="formTrigger"
							:class="availabilitySelectClass"
							@update:duration="updateDuration"
						/>
					</UFormField>

					<div v-if="!followOperationHour" class="space-y-4 border-t border-default pt-4">
						<UFormField :label="t('components.zInput.offDay')" :help="t('components.zInput.offDayNote')">
							<ZSelectMenuDays :days="offDayArray" variant="formTrigger" :class="availabilitySelectClass" @update:days="updateOffDay" />
						</UFormField>

						<div role="group" :aria-labelledby="hoursHeadingId" class="space-y-2">
							<h5 :id="hoursHeadingId" class="text-sm font-medium text-highlighted">{{ t('components.zInput.operatingHours') }}</h5>
							<div class="grid gap-3 @xs:grid-cols-2">
								<ZSelectMenuTime
									:title="t('components.zInput.startTime')"
									:aria-label="t('components.zInput.startTime')"
									:time="formatBookingTime(prodMetadata.start_time)"
									value-format="hh24"
									type="start"
									variant="formTrigger"
									:class="availabilitySelectClass"
									@update:time="updateStartTime"
								/>
								<ZSelectMenuTime
									:title="t('components.zInput.endTime')"
									:aria-label="t('components.zInput.endTime')"
									:time="formatBookingTime(prodMetadata.end_time)"
									value-format="hh24"
									type="end"
									variant="formTrigger"
									:class="availabilitySelectClass"
									@update:time="updateEndTime"
								/>
							</div>
						</div>
					</div>
				</div>
			</section>
		</div>
	</div>
</template>

<script lang="ts" setup>
import type { ServiceMetadata } from 'yeppi-common';
import { GROUP_CODE, MERCHANT, UserRoles } from 'yeppi-common';

import { normalizeToHhmm, selectLabelToHhmm } from '~/utils/time-select-hh24';
import type { StaffBooking } from '~/utils/types/staff-booking';

const { t } = useI18n();
const availabilitySelectClass = 'pe-9 focus-visible:outline-2 focus-visible:outline-primary/75 sm:min-w-0';
const bookingHeadingId = `service-booking-${useId()}`;
const depositHeadingId = `service-deposit-${useId()}`;
const availabilityHeadingId = `service-availability-${useId()}`;
const hoursHeadingId = `service-hours-${useId()}`;
const authStore = useAuthStore();
const canManageStaffRoles = computed(() => [UserRoles.MERCHANT_ADMIN, UserRoles.SUPER_ADMIN].some((role) => role === authStore.user?.role));

type ServiceMetadataExtended = ServiceMetadata & { follow_operation_hour?: boolean; staff_booking?: StaffBooking | null };

const props = defineProps({
	metadata: {
		type: Object as PropType<Record<string, unknown> | undefined>,
		required: false,
	},
	appointmentDepositAmt: {
		type: Number as PropType<number | null | undefined>,
		required: false,
		default: undefined,
	},
});

const emit = defineEmits<{
	'update:productMetadata': [value: ServiceMetadataExtended];
	'update:appointmentDepositAmt': [value: number | null];
}>();

const depositDraft = ref<string | null>(null);
const usesStoreDeposit = computed(() => props.appointmentDepositAmt == null);
const depositInputText = computed(() => depositDraft.value ?? String(props.appointmentDepositAmt ?? 0));

const setStoreDeposit = (value: boolean) => {
	depositDraft.value = null;
	emit('update:appointmentDepositAmt', value ? null : 0);
};

const onDepositInput = (value: string | number | null | undefined) => {
	const text = String(value ?? '');
	const amount = Number(text);
	depositDraft.value = text;
	if (text.trim() && Number.isFinite(amount) && amount >= 0) emit('update:appointmentDepositAmt', amount);
};

watch(
	() => props.appointmentDepositAmt,
	() => {
		depositDraft.value = null;
	},
);

const merchantInfoStore = useMerchantInfoStore();

const prodMetadata = computed<ServiceMetadataExtended>(() => (props.metadata as ServiceMetadataExtended | undefined) ?? {
	requires_booking: false,
	duration: '',
	start_time: null,
	end_time: null,
	off_day: null,
	follow_operation_hour: true,
});

const weekdayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function parseOffDays(raw: string | string[] | null | undefined) {
	const days = Array.isArray(raw) ? raw : (raw ?? '').split(',');
	return days.flatMap((day) => {
		const key = day.trim().toLowerCase();
		return weekdayNames.find((name) => name.toLowerCase() === key || name.slice(0, 3).toLowerCase() === key) ?? [];
	});
}

function formatBookingTime(raw: string | null | undefined): string | null {
	if (!raw) return null;
	const hhmm = selectLabelToHhmm(raw.trim().toLowerCase()) ?? normalizeToHhmm(raw);
	return hhmm ? `${hhmm.slice(0, 2)}:${hhmm.slice(2)}` : null;
}

const followOperationHour = computed(() => prodMetadata.value.follow_operation_hour !== false);
const merchantStartTime = computed(() => formatBookingTime(
	merchantInfoStore.getMerchantInfo(GROUP_CODE.INFO, MERCHANT.OPERATION_START_TIME)?.set_value,
));
const merchantEndTime = computed(() => formatBookingTime(
	merchantInfoStore.getMerchantInfo(GROUP_CODE.INFO, MERCHANT.OPERATION_END_TIME)?.set_value,
));
const merchantOffDays = computed(() => merchantInfoStore.getMerchantInfo(GROUP_CODE.INFO, MERCHANT.OPERATION_OFF_DAYS)?.set_value);
const offDayArray = computed(() => parseOffDays(prodMetadata.value.off_day).map((day) => day.slice(0, 3)));

function emitResolvedMetadata(value: ServiceMetadataExtended) {
	const inherit = value.follow_operation_hour !== false;
	emit('update:productMetadata', {
		...value,
		start_time: inherit ? merchantStartTime.value : formatBookingTime(value.start_time),
		end_time: inherit ? merchantEndTime.value : formatBookingTime(value.end_time),
		off_day: parseOffDays(inherit ? merchantOffDays.value : value.off_day).join(',') || null,
	});
}

const updateRequiresBooking = (value: boolean) => {
	const metadata = { ...prodMetadata.value, requires_booking: value };
	if (!metadata.requires_booking && metadata.staff_booking) metadata.staff_booking = null;
	emitResolvedMetadata(metadata);
};

const updateDuration = (value: string) => {
	emitResolvedMetadata({ ...prodMetadata.value, duration: value });
};

const updateOffDay = (value: string[]) => {
	emitResolvedMetadata({ ...prodMetadata.value, off_day: value.join(',') });
};

const updateFollowOperationHour = (value: boolean) => {
	emitResolvedMetadata({ ...prodMetadata.value, follow_operation_hour: value });
};

const updateStartTime = (value: string) => {
	emitResolvedMetadata({ ...prodMetadata.value, start_time: value });
};

const updateEndTime = (value: string) => {
	emitResolvedMetadata({ ...prodMetadata.value, end_time: value });
};
</script>
