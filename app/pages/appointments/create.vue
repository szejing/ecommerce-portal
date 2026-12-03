<template>
	<ZPagePanel id="staff-appointment" :title="t('staffAppointment.title')" back-to="/appointments">
		<div class="mx-auto flex w-full max-w-[480px] flex-col gap-4 pb-32 lg:pb-4">
			<p class="text-sm text-muted">{{ stepLabel }}</p>
			<p v-if="errorMessage" ref="errorSummary" tabindex="-1" role="alert" class="rounded-lg bg-error/10 p-3 text-sm text-error">{{ errorMessage }}</p>
			<template v-if="!done && step === 1">
				<UButton
					icon="i-heroicons-magnifying-glass"
					:label="t('staffAppointment.chooseService')"
					color="neutral"
					variant="outline"
					block
					class="min-h-11 justify-start"
					@click="chooseService"
				/>
				<div v-if="service" class="flex items-center gap-3 rounded-lg border border-default p-3">
					<ZImage :src="service.thumbnail?.url || ''" alt="" :width="48" :height="48" />
					<div class="min-w-0 flex-1">
						<p class="text-sm font-semibold">{{ service.name }}</p>
						<p v-if="variant" class="text-sm text-muted">{{ variant.name }}</p>
					</div>
					<UFormField :label="t('staffAppointment.quantity')" :error="fieldErrors.qty">
						<UInput v-model="qty" type="number" min="1" step="1" class="w-20" />
					</UFormField>
				</div>
				<div class="space-y-3 rounded-lg border border-default bg-elevated/30 p-3">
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
					<UFormField v-if="outlets.length > 1" :label="t('pages.counterSaleOutlet')" required>
						<USelect v-model="outlet" :items="outletItems" class="w-full" />
					</UFormField>
				</div>
			</template>
			<template v-else-if="!done && step === 2">
				<UFormField :label="t('staffAppointment.date')" required>
					<UPopover :popper="{ placement: 'bottom-start' }">
						<UButton icon="i-heroicons-calendar-days-20-solid" :label="dateLabel" variant="outline" color="neutral" block class="min-h-11 justify-start" />
						<template #content="{ close }">
							<ZDatePicker v-model="dateValue" :min-date="dateMin" @close="close" />
						</template>
					</UPopover>
				</UFormField>
				<UFormField :label="t('staffAppointment.time')" required>
					<div :aria-busy="loadingSlots">
						<div v-if="loadingSlots" class="grid grid-cols-2 gap-2"><USkeleton v-for="n in 6" :key="n" class="h-11" /></div>
						<div v-else-if="slots.length" class="grid grid-cols-2 gap-2">
							<UButton
								v-for="slot in slots"
								:key="slot.start_time"
								:disabled="!slot.available"
								:variant="time === slot.start_time ? 'solid' : 'outline'"
								:color="time === slot.start_time ? 'primary' : 'neutral'"
								:aria-pressed="time === slot.start_time"
								class="min-h-11 justify-center tabular-nums"
								@click="time = slot.start_time"
							>
								{{ slot.start_time }} – {{ slot.end_time }}
							</UButton>
						</div>
						<p v-else class="py-6 text-sm text-muted">{{ t('staffAppointment.noSlots') }}</p>
						<UButton v-if="slotError" :label="t('common.retry')" variant="soft" @click="loadSlots" />
					</div>
				</UFormField>
			</template>
			<template v-else-if="!done && quote">
				<div class="rounded-lg border border-default p-3 text-sm space-y-1">
					<p class="font-semibold">
						{{ service?.name }}<span v-if="variant"> · {{ variant.name }}</span>
					</p>
					<p>{{ name }} · {{ dial }} {{ mobile }}</p>
					<p class="tabular-nums">{{ dateLabel }} · {{ time }} – {{ selectedSlot?.end_time }}</p>
				</div>
				<dl class="space-y-2 rounded-lg border border-default bg-elevated/30 p-3 text-sm">
					<div class="flex justify-between">
						<dt>{{ t('pages.counterSaleSubtotal') }}</dt>
						<dd>{{ money(quote.subtotal) }}</dd>
					</div>
					<div class="flex justify-between">
						<dt>{{ t('pages.counterSaleTax') }}</dt>
						<dd>{{ money(quote.tax) }}</dd>
					</div>
					<div class="flex justify-between font-semibold">
						<dt>{{ t('pages.counterSaleTotal') }}</dt>
						<dd>{{ money(quote.total) }}</dd>
					</div>
					<div class="flex justify-between">
						<dt>{{ t('staffAppointment.deposit') }}</dt>
						<dd>{{ money(quote.deposit_required_amt) }}</dd>
					</div>
				</dl>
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
					<UFormField :label="t('staffAppointment.paymentMethod')" required>
						<USelect v-model="paymentMethod" :items="paymentItems" class="w-full" />
					</UFormField>
					<UFormField v-if="mode === 'offline'" :label="t('pages.counterSaleReference')"><UInput v-model="paymentRef" class="w-full" /></UFormField>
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
					<UButton :loading="sendingConfirmation" :label="t('staffAppointment.retryEmail')" color="neutral" variant="soft" @click="resendConfirmation" />
				</div>
				<p v-if="done.payment_error" role="alert" class="text-sm text-error">{{ done.payment_error }}</p>
				<UButton
					v-if="mode === 'link' && Number(amount) > 0 && done.outstanding_amt > 0"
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
			class="fixed inset-x-0 bottom-0 border-t border-default bg-default p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:border-0"
		>
			<div class="mx-auto flex w-full max-w-[480px] gap-2">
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
				<UButton :loading="busy" :disabled="loadingSlots" class="min-h-12 flex-1 justify-center" :label="actionLabel" @click="next" />
			</div>
		</div>
	</ZPagePanel>
</template>

<script setup lang="ts">
import { formatCurrency, getFormattedDate, PaymentMethodType } from 'yeppi-common';
import type { Product } from '~/utils/types/product';
import type { ProductVariant } from '~/utils/types/product-variant';
import type { PaymentMethod } from '~/utils/types/payment-method';
import type { Outlet } from '~/utils/types/outlet';
import type { StaffAppointmentRequest } from '~/repository/modules/appointment/models/request/staff-appointment.req';
import type { StaffAppointmentQuote, StaffAppointmentResult, AppointmentSlot } from '~/repository/modules/appointment/models/response/staff-appointment.resp';
import { mobileDigits, isCounterSaleMobile, counterSaleErrorMessage } from '~/utils/counter-sale';
import { ZModalOrderCounterSaleCatalogue, ZModalOrderCounterSaleCustomers, ZModalAppointmentPaymentQr } from '#components';

const { t } = useI18n();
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
const dateMin = computed(() => {
	const [year = 0, month = 0, day = 0] = today.split('-').map((part) => Number(part));
	return new Date(year, month - 1, day);
});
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
const dateLabel = computed(() => (dateValue.value ? getFormattedDate(dateValue.value, 'dd/MM/yyyy') : t('staffAppointment.date')));
const time = ref('');
const slots = ref<AppointmentSlot[]>([]);
const loadingSlots = ref(false);
const slotError = ref(false);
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
const sendingConfirmation = ref(false);
const errorMessage = ref('');
const attempted = ref(false);
const fieldErrors = computed(() => ({
	name: attempted.value && !name.value.trim() ? t('staffAppointment.nameRequired') : undefined,
	mobile: attempted.value && (!isCounterSaleMobile(mobile.value) || !mobileDigits(dial.value)) ? t('staffAppointment.mobileRequired') : undefined,
	email: attempted.value && email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? t('staffAppointment.emailInvalid') : undefined,
	qty: attempted.value && (!Number.isInteger(Number(qty.value)) || Number(qty.value) < 1) ? t('staffAppointment.quantityInvalid') : undefined,
	amount:
		attempted.value &&
		(amount.value === '' || !Number.isFinite(Number(amount.value)) || Number(amount.value) < 0 || Number(amount.value) > (quote.value?.total ?? 0))
			? t('staffAppointment.amountInvalid')
			: undefined,
}));
const errorSummary = useTemplateRef('errorSummary');
let generation = 0;
let choosing = false;
let submissionId = '';

const selectedSlot = computed(() => slots.value.find((slot) => slot.available && slot.start_time === time.value));
const outletItems = computed(() => outlets.value.map((value) => ({ label: value.description || value.code, value: value.code })));
const collectionItems = computed(() => [
	{ label: t('staffAppointment.recordPayment'), value: 'offline' },
	{ label: t('staffAppointment.paymentLink'), value: 'link' },
]);
const isOffline = (method: PaymentMethod) =>
	[String(PaymentMethodType.CASH), String(PaymentMethodType.BANK_TRANSFER), 'CASH', 'BANK_TRANSFER'].includes(String(method.type));
const paymentItems = computed(() =>
	methods.value
		.filter((method) => isOffline(method) === (mode.value === 'offline'))
		.map((method) => ({ label: method.desc || method.code, value: method.code })),
);
const stepLabel = computed(() =>
	t(done.value ? 'staffAppointment.confirmed' : ['staffAppointment.details', 'staffAppointment.schedule', 'staffAppointment.review'][step.value - 1]!),
);
const actionLabel = computed(() =>
	step.value < 3
		? t('common.next')
		: t(Number(amount.value) === 0 ? 'staffAppointment.create' : mode.value === 'offline' ? 'staffAppointment.recordPayment' : 'staffAppointment.paymentLink'),
);
const money = (value: number) => formatCurrency(Number(value), quote.value?.currency_code || 'MYR');
watch(paymentItems, (items) => {
	if (!items.some((item) => item.value === paymentMethod.value)) paymentMethod.value = items[0]?.value || '';
});
watch(date, () => {
	time.value = '';
	if (step.value === 2) void loadSlots();
});
async function chooseService() {
	if (choosing) return;
	choosing = true;
	try {
		const selection = await overlay.create(ZModalOrderCounterSaleCatalogue, { destroyOnClose: true }).open({ servicesOnly: true }).result;
		if (selection) {
			service.value = selection.product;
			variant.value = selection.variant;
			time.value = '';
			quote.value = undefined;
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
	const current = ++generation;
	loadingSlots.value = true;
	slotError.value = false;
	slots.value = [];
	try {
		const response = await $api.appointment.available(service.value!.code!, date.value);
		if (current === generation) slots.value = response.time_slots;
	} catch (error) {
		if (current === generation) {
			slotError.value = true;
			errorMessage.value = counterSaleErrorMessage(error, t('staffAppointment.loadFailed'));
		}
	} finally {
		if (current === generation) loadingSlots.value = false;
	}
}
function payload(): StaffAppointmentRequest {
	return {
		prod_code: service.value!.code!,
		prod_variant_code: variant.value?.variant_code,
		qty: Number(qty.value),
		start_date_time: `${date.value}T${time.value}:00+08:00`,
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
			if (
				!service.value?.code ||
				!name.value.trim() ||
				!isCounterSaleMobile(mobile.value) ||
				!mobileDigits(dial.value) ||
				!Number.isInteger(Number(qty.value)) ||
				Number(qty.value) < 1 ||
				(email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()))
			)
				throw new Error(t('staffAppointment.detailsInvalid'));
			const [outletResponse, methodResponse] = await Promise.all([$api.outlet.getMany({ $top: 100 }), $api.paymentMethod.getMany({ $top: 100 })]);
			outlets.value = outletResponse.data ?? [];
			methods.value = methodResponse.data ?? [];
			if (!outlet.value) outlet.value = pickDefaultOutlet();
			step.value = 2;
			attempted.value = false;
			await loadSlots();
		} else if (step.value === 2) {
			if (!selectedSlot.value || date.value < today) throw new Error(t('staffAppointment.timeRequired'));
			quote.value = await $api.appointment.quoteStaff({ ...payload(), collection_mode: 'none', collection_amt: 0 });
			amount.value = String(quote.value.deposit_required_amt);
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
			if (mode.value === 'link' && Number(amount.value) > 0) await openQr();
		}
	} catch (error) {
		const message = typeof error === 'object' && error && 'message' in error ? String(error.message) : t('staffAppointment.createFailed');
		errorMessage.value = counterSaleErrorMessage(error, message);
		if (message.includes('This time is no longer available')) {
			step.value = 2;
			time.value = '';
			await loadSlots();
		}
		await nextTick();
		errorSummary.value?.focus();
	} finally {
		busy.value = false;
	}
}
async function resendConfirmation() {
	if (!done.value || sendingConfirmation.value) return;
	sendingConfirmation.value = true;
	try {
		const response = await $api.appointment.resendConfirmation(done.value.order_no, done.value.appointment_code);
		if (response.status) done.value.notification_error = undefined;
		else done.value.notification_error = t('staffAppointment.emailFailed');
	} catch (error) {
		done.value.notification_error = typeof error === 'object' && error && 'message' in error ? String(error.message) : t('staffAppointment.emailFailed');
	} finally {
		sendingConfirmation.value = false;
	}
}
async function openQr() {
	if (!done.value) return;
	await overlay.create(ZModalAppointmentPaymentQr, { destroyOnClose: true }).open({
		appointment: done.value,
		amount: Number(amount.value),
		paymentMethod: paymentMethod.value,
		currencyCode: quote.value?.currency_code || 'MYR',
		onRefresh: (status: { received_amt: number; outstanding_amt: number }) => {
			if (done.value) Object.assign(done.value, status);
		},
	}).result;
}
function pickDefaultOutlet() {
	return outlets.value.find((value) => value.code === 'HQ')?.code || outlets.value[0]?.code || '';
}
onMounted(async () => {
	try {
		const outletResponse = await $api.outlet.getMany({ $top: 100 });
		outlets.value = outletResponse.data ?? [];
		if (!outlet.value) outlet.value = pickDefaultOutlet();
	} catch {
		/* Retried when continuing to the schedule step. */
	}
});
onBeforeUnmount(() => {
	generation++;
});
</script>
