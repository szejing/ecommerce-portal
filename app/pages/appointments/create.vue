<template>
	<ZPagePanel id="staff-appointment" :title="t('staffAppointment.title')" back-to="/appointments">
		<div :class="['mx-auto flex w-full flex-col gap-4 pb-32 lg:pb-4', step === 1 && !done ? 'max-w-6xl' : 'max-w-[560px]']">
			<!-- Stepper: Schedule → Customer → Review -->
			<ol v-if="!done" class="flex items-center gap-1.5" :aria-label="stepLabel">
				<li v-for="(label, index) in stepLabels" :key="label" class="flex min-w-0 flex-1 items-center gap-1.5 last:flex-none">
					<span
						class="flex min-w-0 items-center gap-2"
						:aria-current="step === index + 1 ? 'step' : undefined"
					>
						<span
							class="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums transition-colors"
							:class="step > index + 1 ? 'bg-primary text-inverted' : step === index + 1 ? 'bg-primary text-inverted ring-4 ring-primary/15' : 'bg-elevated text-muted'"
						>
							<UIcon v-if="step > index + 1" name="i-heroicons-check" class="size-4" />
							<template v-else>{{ index + 1 }}</template>
						</span>
						<span class="hidden truncate text-sm font-medium min-[420px]:block" :class="step === index + 1 ? 'text-highlighted' : 'text-muted'">{{ label }}</span>
					</span>
					<span v-if="index < stepLabels.length - 1" class="h-px min-w-3 flex-1" :class="step > index + 1 ? 'bg-primary' : 'bg-default'" aria-hidden="true" />
				</li>
			</ol>

			<p v-if="errorMessage" ref="errorSummary" tabindex="-1" role="alert" class="rounded-lg bg-error/10 p-3 text-sm text-error">{{ errorMessage }}</p>

			<!-- Step 1 · Service (left/top) + Calendar & availability (right/bottom) -->
			<template v-if="!done && step === 1">
				<div class="grid items-start gap-4 lg:grid-cols-[minmax(290px,340px)_minmax(0,1fr)]">
					<!-- Service rail -->
					<section class="overflow-hidden rounded-xl border border-default bg-default shadow-xs lg:sticky lg:top-4" :aria-label="t('staffAppointment.chooseService')">
						<div class="border-b border-default bg-elevated/40 px-4 py-3">
							<h2 class="flex items-center gap-2 text-sm font-semibold text-highlighted">
								<UIcon name="i-heroicons-sparkles" class="size-4 text-primary" />
								{{ t('staffAppointment.chooseService') }}
							</h2>
						</div>
						<div class="space-y-4 p-4">
							<template v-if="service">
								<div class="flex items-start gap-3">
									<ZImage :src="service.thumbnail?.url || ''" alt="" :width="56" :height="56" class="shrink-0 rounded-lg" />
									<div class="min-w-0 flex-1">
										<p class="truncate text-sm font-semibold text-highlighted">{{ service.name }}</p>
										<p v-if="variant" class="truncate text-sm text-muted">{{ variant.name }}</p>
										<div class="mt-1.5 flex flex-wrap gap-1.5">
											<UBadge v-if="serviceDuration" color="neutral" variant="subtle" size="sm" icon="i-heroicons-clock">{{ serviceDuration }}</UBadge>
											<UBadge color="primary" variant="subtle" size="sm">{{ t('staffAppointment.bookable') }}</UBadge>
										</div>
									</div>
								</div>
								<UButton
									icon="i-heroicons-arrow-path"
									:label="t('staffAppointment.changeService')"
									color="neutral"
									variant="outline"
									block
									class="min-h-11 justify-center"
									@click="chooseService"
								/>
							</template>
							<button
								v-else
								type="button"
								class="flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-default px-4 py-5 text-center transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
								@click="chooseService"
							>
								<span class="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
									<UIcon name="i-heroicons-magnifying-glass" class="size-5" />
								</span>
								<span class="text-sm font-semibold text-highlighted">{{ t('staffAppointment.chooseService') }}</span>
								<span class="text-xs text-muted">{{ t('staffAppointment.chooseServiceHint') }}</span>
							</button>

							<UFormField :label="t('staffAppointment.quantity')" :error="fieldErrors.qty">
								<div class="flex items-center gap-2">
									<UButton icon="i-heroicons-minus" color="neutral" variant="outline" class="min-h-11 min-w-11 justify-center" :aria-label="t('staffAppointment.decreaseQty')" :disabled="Number(qty) <= 1" @click="qty = String(Math.max(1, Number(qty || 1) - 1))" />
									<UInput v-model="qty" type="number" min="1" step="1" class="w-full text-center" :ui="{ base: 'text-center tabular-nums' }" />
									<UButton icon="i-heroicons-plus" color="neutral" variant="outline" class="min-h-11 min-w-11 justify-center" :aria-label="t('staffAppointment.increaseQty')" @click="qty = String(Number(qty || 0) + 1)" />
								</div>
							</UFormField>

							<UFormField v-if="outlets.length > 1" :label="t('pages.counterSaleOutlet')" required>
								<USelect v-model="outlet" :items="outletItems" class="w-full" />
							</UFormField>

							<!-- Live booking summary -->
							<div class="rounded-lg bg-primary/5 p-3 text-sm" aria-live="polite">
								<p class="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-primary uppercase">
									<UIcon name="i-heroicons-calendar-days" class="size-4" />
									{{ t('staffAppointment.bookingSummary') }}
								</p>
								<p class="mt-2 font-medium text-highlighted">{{ service?.name || t('staffAppointment.noServiceYet') }}</p>
								<p class="mt-0.5 tabular-nums text-muted">
									<template v-if="selectedSlot">{{ fullDateLabel }} · {{ selectedSlot.start_time }} – {{ selectedSlot.end_time }}</template>
									<template v-else>{{ fullDateLabel }} · {{ t('staffAppointment.pickTime') }}</template>
								</p>
								<p v-if="knownCustomer" class="mt-1 truncate text-muted">{{ knownCustomer }}</p>
							</div>
						</div>
					</section>

					<!-- Calendar + day availability -->
					<section class="overflow-hidden rounded-xl border border-default bg-default shadow-xs" :aria-label="t('staffAppointment.schedule')">
						<div class="flex flex-wrap items-center gap-2 border-b border-default bg-elevated/40 px-4 py-3">
							<h2 class="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-highlighted">
								<UIcon name="i-heroicons-calendar-days" class="size-4 text-primary" />
								<span class="truncate">{{ t('staffAppointment.pickDateTime') }}</span>
							</h2>
							<UButton :label="t('pages.today')" color="primary" variant="soft" size="sm" class="min-h-9" @click="goToday" />
							<UButton
								:label="t('staffAppointment.nextAvailable')"
								icon="i-heroicons-forward"
								color="neutral"
								variant="outline"
								size="sm"
								class="min-h-9"
								:loading="findingNext"
								:disabled="!service"
								@click="findNextAvailable"
							/>
						</div>

						<div class="grid gap-0 xl:grid-cols-[320px_minmax(0,1fr)]">
							<!-- Month calendar: dots = days that already have bookings -->
							<div class="border-b border-default p-3 xl:border-r xl:border-b-0">
								<UCalendar
									v-model="calendarValue"
									:min-value="todayCalendarDate"
									:week-starts-on="1"
									class="mx-auto w-full max-w-[320px]"
									@update:placeholder="onCalendarPlaceholder"
								>
									<template #day="{ day }">
										<span class="flex flex-col items-center gap-0.5 leading-none">
											<span>{{ day.day }}</span>
											<span v-if="bookingsOn(day)" class="flex items-center gap-0.5" aria-hidden="true">
												<span class="size-1.5 rounded-full bg-error-500" />
												<span v-if="bookingsCountOn(day) > 1" class="text-[9px] font-semibold text-error-500 tabular-nums">{{ bookingsCountOn(day) }}</span>
											</span>
											<span v-else class="size-1.5" aria-hidden="true" />
										</span>
									</template>
								</UCalendar>
								<p class="mx-auto mt-2 flex max-w-[320px] items-center gap-1.5 px-1 text-xs text-muted">
									<span class="size-1.5 shrink-0 rounded-full bg-error-500" aria-hidden="true" />
									{{ t('staffAppointment.calendarBookedHint') }}
								</p>
							</div>

							<!-- Day timeline -->
							<div class="min-w-0 p-4">
								<div class="flex flex-wrap items-center gap-2">
									<h3 class="min-w-0 flex-1 truncate text-sm font-semibold text-highlighted" aria-live="polite">{{ fullDateLabel }}</h3>
									<UBadge v-if="service && !loadingSlots" color="success" variant="subtle" size="sm">{{ t('staffAppointment.freeCount', { count: availableCount }) }}</UBadge>
									<UBadge v-if="service && !loadingSlots && bookedCount" color="error" variant="subtle" size="sm">{{ t('staffAppointment.bookedCount', { count: bookedCount }) }}</UBadge>
								</div>

								<div v-if="!service" class="flex flex-col items-center justify-center gap-2 py-12 text-center">
									<UIcon name="i-heroicons-cursor-arrow-rays" class="size-10 text-dimmed" />
									<p class="max-w-60 text-sm text-muted">{{ t('staffAppointment.chooseServiceFirst') }}</p>
								</div>
								<div v-else :aria-busy="loadingSlots">
									<div v-if="loadingSlots" class="mt-3 space-y-2">
										<USkeleton v-for="n in 5" :key="n" class="h-12 w-full" />
									</div>
									<template v-else-if="slots.length">
										<!-- Legend -->
										<div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
											<span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-success-500" />{{ t('staffAppointment.available') }}</span>
											<span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-error-500" />{{ t('staffAppointment.booked') }}</span>
											<span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-gray-400" />{{ t('staffAppointment.passed') }}</span>
										</div>
										<div class="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1" role="radiogroup" :aria-label="t('staffAppointment.time')">
											<template v-for="slot in slots" :key="slot.start_time">
												<button
													v-if="slotState(slot) === 'available' || slotState(slot) === 'selected'"
													type="button"
													role="radio"
													:aria-checked="slotState(slot) === 'selected'"
													class="flex min-h-12 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary"
													:class="slotState(slot) === 'selected' ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'border-default hover:border-primary/50 hover:bg-primary/5'"
													@click="time = slot.start_time"
												>
													<span class="w-28 shrink-0 text-sm font-semibold tabular-nums text-highlighted">{{ slot.start_time }} – {{ slot.end_time }}</span>
													<span class="min-w-0 flex-1 truncate text-sm text-muted">{{ t('staffAppointment.available') }}</span>
													<UIcon v-if="slotState(slot) === 'selected'" name="i-heroicons-check-circle" class="size-5 shrink-0 text-primary" />
													<span v-else class="size-2 shrink-0 rounded-full bg-success-500" aria-hidden="true" />
												</button>
												<div
													v-else
													class="flex min-h-12 w-full items-center gap-3 rounded-lg border border-default bg-elevated/40 px-3 py-2 opacity-75"
													:aria-label="`${slot.start_time} – ${slot.end_time} · ${t(slotState(slot) === 'booked' ? 'staffAppointment.booked' : 'staffAppointment.passed')}`"
												>
													<span class="w-28 shrink-0 text-sm font-medium tabular-nums text-muted line-through decoration-error/60">{{ slot.start_time }} – {{ slot.end_time }}</span>
													<span class="min-w-0 flex-1 truncate text-sm text-muted">
														<template v-if="slotState(slot) === 'booked' && slotBooking(slot)">
															<span class="font-medium text-highlighted">{{ slotBooking(slot)?.customer_name }}</span>
															<span v-if="slotBooking(slot)?.appt_desc"> · {{ slotBooking(slot)?.appt_desc }}</span>
														</template>
														<template v-else>{{ t(slotState(slot) === 'booked' ? 'staffAppointment.booked' : 'staffAppointment.passed') }}</template>
													</span>
													<UBadge v-if="slotState(slot) === 'booked' && slotBooking(slot)" :color="getAppointmentStatusColor(slotBooking(slot)!.status)" variant="subtle" size="sm" class="shrink-0">
														{{ t('options.' + slotBooking(slot)!.status.toLowerCase()) }}
													</UBadge>
													<UBadge v-else :color="slotState(slot) === 'booked' ? 'error' : 'neutral'" variant="subtle" size="sm" class="shrink-0">
														{{ t(slotState(slot) === 'booked' ? 'staffAppointment.booked' : 'staffAppointment.passed') }}
													</UBadge>
												</div>
											</template>
										</div>
									</template>
									<div v-else class="py-10 text-center">
										<UIcon name="i-heroicons-moon" class="mx-auto size-10 text-dimmed" />
										<p class="mt-2 text-sm text-muted">{{ t('staffAppointment.noSlots') }}</p>
										<UButton :label="t('staffAppointment.nextAvailable')" icon="i-heroicons-forward" variant="soft" class="mt-3 min-h-11" :loading="findingNext" @click="findNextAvailable" />
									</div>
									<UButton v-if="slotError" :label="t('common.retry')" variant="soft" class="mt-3 min-h-11" @click="loadSlots" />
								</div>
							</div>
						</div>
						<div v-if="staffSelection && selectedSlot" class="border-t border-default p-4">
							<UFormField
								:label="t('staffRoles.chooseProvider', { role: staffSelection.label })"
								:required="staffSelection.required"
								:error="fieldErrors.staff"
							>
								<USelect v-model="staffChoice" :items="staffOptions" :placeholder="t('staffRoles.selectProvider')" class="w-full" />
							</UFormField>
						</div>
					</section>
				</div>
			</template>

			<!-- Step 2 · Customer only -->
			<template v-else-if="!done && step === 2">
				<section class="overflow-hidden rounded-xl border border-default bg-default shadow-xs" :aria-label="t('staffAppointment.customerDetails')">
					<div class="border-b border-default bg-elevated/40 px-4 py-3">
						<h2 class="flex items-center gap-2 text-sm font-semibold text-highlighted">
							<UIcon name="i-heroicons-user" class="size-4 text-primary" />
							{{ t('staffAppointment.customerDetails') }}
						</h2>
						<p class="mt-0.5 truncate text-sm text-muted">{{ service?.name }} · {{ fullDateLabel }} · {{ selectedSlot?.start_time }} – {{ selectedSlot?.end_time }}</p>
					</div>
					<div class="space-y-3 p-4">
						<UButton
							icon="i-heroicons-magnifying-glass"
							:label="t('pages.counterSaleFindCustomer')"
							color="neutral"
							variant="outline"
							block
							class="min-h-11 justify-start"
							@click="chooseCustomer"
						/>
						<UFormField :label="t('pages.counterSaleName')" :error="fieldErrors.name" required>
							<UInput v-model="name" autocomplete="name" class="w-full" />
						</UFormField>
						<UFormField :label="t('pages.counterSaleMobile')" :error="fieldErrors.mobile" required>
							<ZPhoneInput v-model:dial-code="dial" v-model:phone-no="mobile" />
						</UFormField>
						<UFormField :label="t('pages.counterSaleEmail')" :error="fieldErrors.email || undefined">
							<UInput v-model="email" type="email" autocomplete="email" class="w-full" />
						</UFormField>
					</div>
				</section>
			</template>

			<!-- Step 3 · Review & payment -->
			<template v-else-if="!done && quote">
				<div class="overflow-hidden rounded-xl border border-default bg-default shadow-xs">
					<div class="flex items-center gap-3 border-b border-default bg-elevated/40 p-3">
						<ZImage :src="service?.thumbnail?.url || ''" alt="" :width="48" :height="48" class="shrink-0 rounded-lg" />
						<div class="min-w-0 flex-1 text-sm">
							<p class="truncate font-semibold text-highlighted">
								{{ service?.name }}<span v-if="variant"> · {{ variant.name }}</span>
							</p>
							<p class="truncate text-muted">{{ name }} · {{ dial }} {{ mobile }}</p>
							<p class="tabular-nums text-muted">{{ fullDateLabel }} · {{ time }} – {{ selectedSlot?.end_time }}</p>
						</div>
						<UBadge color="primary" variant="subtle" class="shrink-0 tabular-nums">× {{ qty }}</UBadge>
					</div>
					<dl class="space-y-2 p-4 text-sm">
						<div class="flex justify-between">
							<dt>{{ t('pages.counterSaleSubtotal') }}</dt>
							<dd class="tabular-nums">{{ money(quote.subtotal) }}</dd>
						</div>
						<div class="flex justify-between">
							<dt>{{ t('pages.counterSaleTax') }}</dt>
							<dd class="tabular-nums">{{ money(quote.tax) }}</dd>
						</div>
						<div class="flex justify-between border-t border-default pt-2 font-semibold">
							<dt>{{ t('pages.counterSaleTotal') }}</dt>
							<dd class="tabular-nums">{{ money(quote.total) }}</dd>
						</div>
						<div class="flex justify-between">
							<dt>{{ t('staffAppointment.deposit') }}</dt>
							<dd class="tabular-nums">{{ money(quote.deposit_required_amt) }}</dd>
						</div>
					</dl>
				</div>
				<UFormField
					:label="t('staffAppointment.collect')"
					:error="fieldErrors.amount"
					required
					:help="t('staffAppointment.amountHelp', { amount: money(quote.total) })"
				>
					<UInput v-model="amount" type="number" min="0" :max="quote.total" step="0.01" class="w-full" />
				</UFormField>
				<template v-if="Number(amount) > 0">
					<URadioGroup v-model="mode" :items="collectionItems" variant="card" :aria-label="t('staffAppointment.collectionMethod')" />
					<UFormField v-if="paymentItems.length" :label="t('staffAppointment.paymentMethod')" required>
						<USelect v-model="paymentMethod" :items="paymentItems" class="w-full" />
					</UFormField>
					<p v-else class="text-sm text-muted">{{ t('staffAppointment.noPaymentMethods') }}</p>
					<UFormField v-if="mode === 'offline' && paymentItems.length" :label="t('pages.counterSaleReference')">
						<UInput v-model="paymentRef" class="w-full" />
					</UFormField>
				</template>
				<div class="flex justify-between text-sm">
					<span>{{ t('staffAppointment.balanceAfter') }}</span><span class="font-semibold tabular-nums">{{ money(Math.max(0, quote.total - Number(amount || 0))) }}</span>
				</div>
				<p class="text-sm text-muted">{{ t('staffAppointment.immediate') }}</p>
			</template>

			<template v-else-if="done">
				<div class="space-y-2 py-3 text-center">
					<UIcon name="i-heroicons-check-circle" class="size-12 text-primary" />
					<h2 class="text-lg font-semibold">{{ t('staffAppointment.confirmed') }}</h2>
					<p>{{ done.appointment_code }}</p>
				</div>
				<dl class="space-y-2 rounded-lg border border-default p-3 text-sm">
					<div class="flex justify-between">
						<dt>{{ t('pages.counterSaleOrder') }}</dt>
						<dd>{{ done.order_no }}</dd>
					</div>
					<div class="flex justify-between">
						<dt>{{ t('pages.counterSaleTotal') }}</dt>
						<dd>{{ money(done.payable_total) }}</dd>
					</div>
					<div class="flex justify-between">
						<dt>{{ t('staffAppointment.received') }}</dt>
						<dd>{{ money(done.received_amt) }}</dd>
					</div>
					<div class="flex justify-between">
						<dt>{{ t('staffAppointment.outstanding') }}</dt>
						<dd>{{ money(done.outstanding_amt) }}</dd>
					</div>
				</dl>
				<div v-if="done.notification_error" class="space-y-2">
					<p role="alert" class="text-sm text-error">{{ done.notification_error }}</p>
					<UButton
						:loading="retryingNotifications"
						:label="t('staffAppointment.retryNotifications')"
						color="neutral"
						variant="soft"
						@click="retryNotifications"
					/>
				</div>
				<p v-if="done.payment_error" role="alert" class="text-sm text-error">{{ done.payment_error }}</p>
				<UButton
					v-if="canOpenQr"
					:label="t('components.orderDetail.generatePaymentQr')"
					block
					class="min-h-11"
					@click="openQr"
				/>
				<UButton
					:to="`/appointments?code=${encodeURIComponent(done.appointment_code)}`"
					:label="t('staffAppointment.openAppointment')"
					block
					variant="soft"
					class="min-h-11"
				/>
				<UButton
					:to="`/orders/${encodeURIComponent(done.order_no)}?type=order`"
					:label="t('staffAppointment.openOrder')"
					block
					variant="outline"
					color="neutral"
					class="min-h-11"
				/>
			</template>
		</div>
		<div
			v-if="!done"
			class="fixed inset-x-0 bottom-0 border-t border-default bg-default p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0"
		>
			<div :class="['mx-auto flex w-full items-center gap-2', step === 1 ? 'max-w-6xl' : 'max-w-[560px]']">
				<p v-if="step === 1" class="hidden min-w-0 flex-1 truncate text-sm text-muted lg:block" aria-live="polite">
					{{ footerSummary }}
				</p>
				<UButton
					v-if="step > 1"
					:disabled="busy"
					color="neutral"
					variant="outline"
					class="min-h-12"
					:label="t('common.back')"
					@click="
						step--;
						errorMessage = '';
					"
				/>
				<UButton :loading="busy" :disabled="loadingSlots && step === 1" class="min-h-12 flex-1 justify-center lg:max-w-72 lg:flex-none" :label="actionLabel" @click="next" />
			</div>
		</div>
	</ZPagePanel>
</template>

<script setup lang="ts">
import { CalendarDate, type DateValue } from '@internationalized/date';
import { AppointmentStatus, CALLBACK_PROVIDER, formatCurrency, getFormattedDate, PaymentMethodType } from 'yeppi-common';
import type { Product } from '~/utils/types/product';
import type { ProductVariant } from '~/utils/types/product-variant';
import type { PaymentMethod } from '~/utils/types/payment-method';
import type { Outlet } from '~/utils/types/outlet';
import type { Appointment } from '~/utils/types/appointment';
import type { StaffAppointmentRequest } from '~/repository/modules/appointment/models/request/staff-appointment.req';
import type {
	AppointmentSlot,
	AppointmentStaffSelection,
	StaffAppointmentPaymentLinkResp,
	StaffAppointmentPaymentStatusResp,
	StaffAppointmentQuote,
	StaffAppointmentResult,
} from '~/repository/modules/appointment/models/response/staff-appointment.resp';
import { mobileDigits, isCounterSaleMobile, counterSaleErrorMessage } from '~/utils/counter-sale';
import { getAppointmentStatusColor } from '~/utils/options';
import { ZModalOrderCounterSaleCatalogue, ZModalOrderCounterSaleCustomers, ZModalAppointmentPaymentQr } from '#components';

const { t } = useI18n();
const route = useRoute();
const { $api } = useNuxtApp();
const overlay = useOverlay();
useHead({ title: () => t('staffAppointment.title') });
const localDate = (value: Date) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
const today = localDate(new Date());
const step = ref(1);
const service = ref<Product>();
const variant = ref<ProductVariant>();
const qty = ref('1');
const name = ref('');
const dial = ref('+60');
const mobile = ref('');
const email = ref('');
const date = ref(today);
const dateValue = computed<Date | null>({
	get() {
		const [year = 0, month = 0, day = 0] = date.value.split('-').map((part) => Number(part));
		if (!year || !month || !day) return null;
		return new Date(year, month - 1, day);
	},
	set(value) {
		if (!value) return;
		const next = localDate(value);
		if (next < today) return;
		date.value = next;
	},
});
const toCalendarDate = (value: string) => {
	const [year = 0, month = 0, day = 0] = value.split('-').map((part) => Number(part));
	return new CalendarDate(year, month, day);
};
const todayCalendarDate = computed(() => toCalendarDate(today));
const calendarPlaceholder = ref<DateValue>(toCalendarDate(today));
const calendarValue = computed<DateValue>({
	get: () => toCalendarDate(date.value),
	set: (value) => {
		if (!value) return;
		const next = `${value.year}-${String(value.month).padStart(2, '0')}-${String(value.day).padStart(2, '0')}`;
		if (next < today) return;
		date.value = next;
	},
});
const onCalendarPlaceholder = (value: DateValue) => {
	calendarPlaceholder.value = new CalendarDate(value.year, value.month, value.day);
	void loadMonthBookings(value.year, value.month);
};
const dateLabel = computed(() => (dateValue.value ? getFormattedDate(dateValue.value, 'dd/MM/yyyy') : t('staffAppointment.date')));
const fullDateLabel = computed(() => (dateValue.value ? getFormattedDate(dateValue.value, 'EEEE, d MMM yyyy') : dateLabel.value));
const time = ref('');
const staffSelection = ref<AppointmentStaffSelection | null>(null);
const staffChoice = ref<string>();
const slots = ref<AppointmentSlot[]>([]);
const loadingSlots = ref(false);
const slotError = ref(false);
const findingNext = ref(false);
const outlets = ref<Outlet[]>([]);
const outlet = ref('');
const methods = ref<PaymentMethod[]>([]);
const paymentMethod = ref('');
const paymentRef = ref('');
const mode = ref<'offline' | 'link'>('offline');
const amount = ref('0');
const quote = ref<StaffAppointmentQuote>();
const done = ref<StaffAppointmentResult>();
const busy = ref(false);
const retryingNotifications = ref(false);
const errorMessage = ref('');
const attempted = ref(false);
const fieldErrors = computed(() => ({
	name: attempted.value && step.value === 2 && !name.value.trim() ? t('staffAppointment.nameRequired') : undefined,
	mobile: attempted.value && step.value === 2 && (!isCounterSaleMobile(mobile.value) || !mobileDigits(dial.value)) ? t('staffAppointment.mobileRequired') : undefined,
	email: attempted.value && step.value === 2 && email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? t('staffAppointment.emailInvalid') : undefined,
	staff: attempted.value && step.value === 1 && staffSelection.value?.required && !staffChoice.value ? t('staffRoles.providerRequired') : undefined,
	qty: attempted.value && step.value === 1 && (!Number.isInteger(Number(qty.value)) || Number(qty.value) < 1) ? t('staffAppointment.quantityInvalid') : undefined,
	amount:
		attempted.value &&
		step.value === 3 &&
		(amount.value === '' || !Number.isFinite(Number(amount.value)) || Number(amount.value) < 0 || Number(amount.value) > (quote.value?.total ?? 0))
			? t('staffAppointment.amountInvalid')
			: undefined,
}));
const errorSummary = useTemplateRef('errorSummary');
let generation = 0;
let monthGeneration = 0;
let choosing = false;
let submissionId = '';

const selectedSlot = computed(() => slots.value.find((slot) => slot.available && slot.start_time === time.value));
const staffOptions = computed(() => {
	if (!staffSelection.value || !selectedSlot.value) return [];
	const available = new Set(selectedSlot.value.available_staff_ids ?? []);
	const staff = staffSelection.value.staff
		.filter(({ id }) => available.has(id))
		.map(({ id, name }) => ({ label: name, value: id }));
	return staffSelection.value.required ? staff : [{ label: t('staffRoles.noPreference'), value: 'auto' }, ...staff];
});
watch(staffOptions, (options) => {
	if (!options.some(({ value }) => value === staffChoice.value)) {
		staffChoice.value = !staffSelection.value?.required && options.length ? 'auto' : undefined;
	}
});
const serviceDuration = computed(() => {
	const duration = (service.value?.metadata as { duration?: string } | undefined)?.duration;
	return duration ? String(duration) : '';
});
const outletItems = computed(() => outlets.value.map((value) => ({ label: value.description || value.code, value: value.code })));
const isOffline = (method: PaymentMethod) =>
	[String(PaymentMethodType.CASH), String(PaymentMethodType.BANK_TRANSFER), 'CASH', 'BANK_TRANSFER'].includes(String(method.type));
const eligibleMethods = computed(() => methods.value.filter((method) => method.is_active && method.currency_code === quote.value?.currency_code));
const offlineMethods = computed(() => eligibleMethods.value.filter(isOffline));
const hostedMethods = computed(() => eligibleMethods.value.filter((method) => !isOffline(method) && method.provider_code === CALLBACK_PROVIDER.FIUU));
const collectionItems = computed(() => [
	{ label: t('staffAppointment.recordPayment'), value: 'offline', disabled: !offlineMethods.value.length },
	{ label: t('staffAppointment.paymentLink'), value: 'link', disabled: !hostedMethods.value.length },
]);
const paymentItems = computed(() =>
	(mode.value === 'offline' ? offlineMethods.value : hostedMethods.value).map((method) => ({ label: method.desc || method.code, value: method.code })),
);
const canOpenQr = computed(() =>
	done.value?.collection_mode === 'link' &&
	!!done.value.payment_method &&
	Number(done.value.collection_amt) > 0 &&
	done.value.outstanding_amt > 0 &&
	done.value.status !== 'paid' &&
	done.value.status !== 'cancelled',
);
const stepLabels = computed(() => [t('staffAppointment.schedule'), t('staffAppointment.customerDetails'), t('staffAppointment.review')]);
const stepLabel = computed(() => (done.value ? t('staffAppointment.confirmed') : stepLabels.value[step.value - 1]!));
const actionLabel = computed(() =>
	step.value < 3
		? t('common.next')
		: t(Number(amount.value) === 0 ? 'staffAppointment.create' : mode.value === 'offline' ? 'staffAppointment.recordPayment' : 'staffAppointment.paymentLink'),
);
const footerSummary = computed(() => {
	if (!service.value) return t('staffAppointment.chooseServiceFirst');
	const when = selectedSlot.value ? `${fullDateLabel.value} · ${selectedSlot.value.start_time} – ${selectedSlot.value.end_time}` : `${fullDateLabel.value} · ${t('staffAppointment.pickTime')}`;
	return `${service.value.name} · ${when}`;
});
const knownCustomer = computed(() => {
	const label = name.value.trim();
	const phone = mobile.value.trim() ? `${dial.value} ${mobile.value.trim()}` : '';
	return [label, phone].filter(Boolean).join(' · ');
});
const currencyCode = computed(() => done.value?.currency_code || quote.value?.currency_code || 'MYR');
const money = (value: number) => formatCurrency(Number(value), currencyCode.value);

/* Booked appointments shown on the calendar + day timeline (slots stay the source of truth for availability). */
const monthBookings = ref<Appointment[]>([]);
const excludedBookingStatuses: string[] = [AppointmentStatus.CANCELLED, AppointmentStatus.VOIDED, AppointmentStatus.NO_SHOW];
const bookingsByDay = computed(() => {
	const map: Record<string, Appointment[]> = {};
	for (const booking of monthBookings.value) {
		if (excludedBookingStatuses.includes(String(booking.status))) continue;
		const key = localDate(new Date(booking.start_date_time));
		(map[key] ??= []).push(booking);
	}
	for (const list of Object.values(map)) list.sort((a, b) => new Date(a.start_date_time).getTime() - new Date(b.start_date_time).getTime());
	return map;
});
const dayBookings = computed(() => bookingsByDay.value[date.value] ?? []);
const bookingsCountOn = (day: DateValue) => bookingsByDay.value[`${day.year}-${String(day.month).padStart(2, '0')}-${String(day.day).padStart(2, '0')}`]?.length ?? 0;
const bookingsOn = (day: DateValue) => bookingsCountOn(day) > 0;

type SlotState = 'selected' | 'available' | 'booked' | 'passed';
const slotState = (slot: AppointmentSlot): SlotState => {
	if (slot.available) return time.value === slot.start_time ? 'selected' : 'available';
	return new Date(`${date.value}T${slot.start_time}:00`) <= new Date() ? 'passed' : 'booked';
};
const slotBooking = (slot: AppointmentSlot): Appointment | undefined => {
	const start = new Date(`${date.value}T${slot.start_time}:00`).getTime();
	const end = new Date(`${date.value}T${slot.end_time}:00`).getTime();
	return dayBookings.value.find((booking) => new Date(booking.start_date_time).getTime() < end && new Date(booking.end_date_time ?? booking.start_date_time).getTime() > start);
};
const availableCount = computed(() => slots.value.filter((slot) => slot.available).length);
const bookedCount = computed(() => slots.value.filter((slot) => slotState(slot) === 'booked').length);

async function loadMonthBookings(year: number, month: number) {
	const current = ++monthGeneration;
	const monthKey = `${year}-${String(month).padStart(2, '0')}`;
	const lastDay = new Date(year, month, 0).getDate();
	try {
		const response = await $api.appointment.getMany({
			$top: 100,
			$filter: `(start_date_time between '${monthKey}-01' and '${monthKey}-${String(lastDay).padStart(2, '0')}T23:59:59')`,
			$orderby: 'start_date_time asc',
		});
		if (current === monthGeneration) monthBookings.value = response.data ?? [];
	} catch {
		/* Calendar dots are a guide only; the slot list remains authoritative. */
		if (current === monthGeneration) monthBookings.value = [];
	}
}

watch(paymentItems, (items) => {
	if (!items.some((item) => item.value === paymentMethod.value)) paymentMethod.value = items[0]?.value || '';
});
watch(date, () => {
	time.value = '';
	if (service.value) void loadSlots();
	const [year = 0, month = 0] = date.value.split('-').map((part) => Number(part));
	if (year && month && (calendarPlaceholder.value.year !== year || calendarPlaceholder.value.month !== month)) {
		calendarPlaceholder.value = new CalendarDate(year, month, 1);
		void loadMonthBookings(year, month);
	}
});
watch(service, () => {
	time.value = '';
	quote.value = undefined;
	if (service.value) void loadSlots();
	else slots.value = [];
});
async function chooseService() {
	if (choosing) return;
	choosing = true;
	try {
		const selection = await overlay.create(ZModalOrderCounterSaleCatalogue, { destroyOnClose: true }).open({ servicesOnly: true }).result;
		if (selection) {
			service.value = selection.product;
			variant.value = selection.variant;
		}
	} finally {
		choosing = false;
	}
}
async function chooseCustomer() {
	if (choosing) return;
	choosing = true;
	try {
		const customer = await overlay.create(ZModalOrderCounterSaleCustomers, { destroyOnClose: true }).open().result;
		if (customer) {
			name.value = customer.name || '';
			dial.value = `+${mobileDigits(customer.dial_code || '60')}`;
			mobile.value = customer.phone_no || '';
			email.value = customer.email_address || '';
		}
	} finally {
		choosing = false;
	}
}
async function loadSlots() {
	if (!service.value?.code) return;
	const current = ++generation;
	loadingSlots.value = true;
	slotError.value = false;
	slots.value = [];
	try {
		const response = await $api.appointment.available(service.value.code, date.value);
		if (current === generation) {
			staffSelection.value = response.staff_selection ?? null;
			slots.value = response.time_slots;
		}
	} catch (error) {
		if (current === generation) {
			slotError.value = true;
			errorMessage.value = counterSaleErrorMessage(error, t('staffAppointment.loadFailed'));
		}
	} finally {
		if (current === generation) loadingSlots.value = false;
	}
}
function goToday() {
	date.value = today;
	calendarPlaceholder.value = toCalendarDate(today);
}
/** Scan the next 14 days for the first open slot and jump straight to it. */
async function findNextAvailable() {
	if (!service.value?.code || findingNext.value) return;
	findingNext.value = true;
	errorMessage.value = '';
	try {
		const cursor = new Date(`${date.value}T00:00:00`);
		for (let offset = 0; offset < 14; offset++) {
			const day = new Date(cursor);
			day.setDate(day.getDate() + offset);
			const key = localDate(day);
			if (key < today) continue;
			const response = await $api.appointment.available(service.value.code, key);
			const slot = response.time_slots.find((candidate) => candidate.available);
			if (slot) {
				date.value = key;
				await loadSlots();
				time.value = slot.start_time;
				return;
			}
		}
		errorMessage.value = t('staffAppointment.noSlots');
	} catch (error) {
		errorMessage.value = counterSaleErrorMessage(error, t('staffAppointment.loadFailed'));
	} finally {
		findingNext.value = false;
	}
}
function payload(): StaffAppointmentRequest {
	return {
		prod_code: service.value!.code!,
		prod_variant_code: variant.value?.variant_code,
		qty: Number(qty.value),
		start_date_time: `${date.value}T${time.value}:00+08:00`,
		requested_staff_id: staffChoice.value && staffChoice.value !== 'auto' ? staffChoice.value : undefined,
		customer: {
			name: name.value.trim(),
			dial_code: mobileDigits(dial.value),
			phone_no: mobileDigits(mobile.value),
			email_address: email.value.trim() || undefined,
		},
		outlet_code: outlet.value || undefined,
		collection_mode: Number(amount.value) === 0 ? 'none' : mode.value,
		collection_amt: Number(amount.value),
		payment_method: Number(amount.value) > 0 ? paymentMethod.value : undefined,
		payment_ref: paymentRef.value.trim() || undefined,
	};
}
async function next() {
	if (busy.value) return;
	errorMessage.value = '';
	busy.value = true;
	attempted.value = true;
	try {
		if (step.value === 1) {
			if (!service.value?.code || !Number.isInteger(Number(qty.value)) || Number(qty.value) < 1 || !selectedSlot.value || date.value < today)
				throw new Error(t('staffAppointment.scheduleInvalid'));
			if (staffSelection.value?.required && !staffChoice.value) throw new Error(t('staffRoles.providerRequired'));
			const [outletResponse, methodResponse] = await Promise.all([$api.outlet.getMany({ $top: 100 }), $api.paymentMethod.getMany({ $top: 100 })]);
			outlets.value = outletResponse.data ?? [];
			methods.value = methodResponse.data ?? [];
			if (!outlet.value) outlet.value = pickDefaultOutlet();
			step.value = 2;
			attempted.value = false;
		} else if (step.value === 2) {
			if (
				!name.value.trim() ||
				!isCounterSaleMobile(mobile.value) ||
				!mobileDigits(dial.value) ||
				(email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()))
			)
				throw new Error(t('staffAppointment.detailsInvalid'));
			quote.value = await $api.appointment.quoteStaff({ ...payload(), collection_mode: 'none', collection_amt: 0 });
			amount.value = String(quote.value.total);
			if (mode.value === 'offline' && !offlineMethods.value.length && hostedMethods.value.length) mode.value = 'link';
			else if (mode.value === 'link' && !hostedMethods.value.length) mode.value = 'offline';
			step.value = 3;
			attempted.value = false;
		} else {
			if (
				amount.value === '' ||
				!Number.isFinite(Number(amount.value)) ||
				Number(amount.value) < 0 ||
				Number(amount.value) > (quote.value?.total ?? 0) ||
				(Number(amount.value) > 0 && !paymentMethod.value)
			)
				throw new Error(t('staffAppointment.amountInvalid'));
			const body = payload();
			if (!submissionId) submissionId = crypto.randomUUID();
			done.value = await $api.appointment.createStaff({ ...body, submission_id: submissionId });
			if (canOpenQr.value) await openQr();
		}
	} catch (error) {
		const message = typeof error === 'object' && error && 'message' in error ? String(error.message) : t('staffAppointment.createFailed');
		errorMessage.value = counterSaleErrorMessage(error, message);
		if (message.includes('This time is no longer available')) {
			step.value = 1;
			time.value = '';
			await loadSlots();
		}
		await nextTick();
		errorSummary.value?.focus();
	} finally {
		busy.value = false;
	}
}
async function retryNotifications() {
	if (!done.value || retryingNotifications.value) return;
	retryingNotifications.value = true;
	try {
		const response = await $api.appointment.retryNotifications(done.value.appointment_code);
		done.value.notification_error = response.notification_error;
	} catch (error) {
		done.value.notification_error = counterSaleErrorMessage(error, t('staffAppointment.notificationsFailed'));
	} finally {
		retryingNotifications.value = false;
	}
}
async function openQr() {
	const booking = done.value;
	if (!canOpenQr.value || !booking?.payment_method) return;
	await overlay.create(ZModalAppointmentPaymentQr, { destroyOnClose: true }).open({
		appointment: booking,
		amount: Number(booking.collection_amt),
		paymentMethod: booking.payment_method,
		currencyCode: currencyCode.value,
		onRefresh: (status: StaffAppointmentPaymentStatusResp) => {
			Object.assign(booking, status);
		},
		onLink: (link: StaffAppointmentPaymentLinkResp) => {
			Object.assign(booking, link, { status: 'pending', payment_error: undefined });
		},
	}).result;
}
function pickDefaultOutlet() {
	return outlets.value.find((value) => value.code === 'HQ')?.code || outlets.value[0]?.code || '';
}
function applyCustomerQuery() {
	const q = route.query;
	if (typeof q.name === 'string') name.value = q.name;
	if (typeof q.email === 'string') email.value = q.email;
	if (typeof q.phone_no === 'string') mobile.value = q.phone_no;
	if (typeof q.dial_code === 'string') {
		const code = q.dial_code.replace(/\D/g, '');
		if (code) dial.value = `+${code}`;
	}
}

onMounted(async () => {
	applyCustomerQuery();
	void loadMonthBookings(calendarPlaceholder.value.year, calendarPlaceholder.value.month);
	try {
		const outletResponse = await $api.outlet.getMany({ $top: 100 });
		outlets.value = outletResponse.data ?? [];
		if (!outlet.value) outlet.value = pickDefaultOutlet();
	} catch {
		/* Retried when continuing past the schedule step. */
	}
});
onBeforeUnmount(() => {
	generation++;
	monthGeneration++;
});
</script>
