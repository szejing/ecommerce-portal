<template>
	<ZPagePanel id="customer-detail" :title="pageTitle" back-to="/customers">
		<div v-if="loading && !current_customer" class="w-full animate-in fade-in duration-200 space-y-6">
			<USkeleton class="h-32 w-full rounded-lg" />
			<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
				<USkeleton class="h-64 rounded-lg" />
				<div class="lg:col-span-2 space-y-4">
					<USkeleton class="h-10 w-full max-w-sm" />
					<USkeleton class="h-48 rounded-lg" />
				</div>
			</div>
		</div>

		<div v-else-if="customer_not_found" class="flex flex-col items-center justify-center py-16 gap-4">
			<UIcon name="i-heroicons-user-group" class="w-16 h-16 text-neutral-300" />
			<p class="text-default">{{ t('pages.customerNotFound', { customerNo: custNo }) }}</p>
			<UButton color="primary" variant="soft" :to="'/customers'">{{ t('nav.customers') }}</UButton>
		</div>

		<div v-else-if="current_customer" class="space-y-6 max-w-6xl">
			<!-- Customer header card -->
			<UCard>
				<div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
					<div class="space-y-2">
						<h1 class="text-xl font-bold text-default">
							{{ current_customer.name || current_customer.customer_no }}
						</h1>
						<div class="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-muted">
							<span v-if="phoneDisplay" class="inline-flex items-center gap-1.5">
								<UIcon name="i-heroicons-phone" class="w-4 h-4 shrink-0" />
								{{ phoneDisplay }}
							</span>
							<span v-if="current_customer.email_address" class="inline-flex items-center gap-1.5">
								<UIcon name="i-heroicons-envelope" class="w-4 h-4 shrink-0" />
								{{ current_customer.email_address }}
							</span>
						</div>
					</div>
					<div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:justify-end">
						<UButton
							:label="t('staffAppointment.title')"
							icon="i-heroicons-calendar-days"
							color="primary"
							variant="soft"
							class="min-h-11 w-full justify-center sm:w-auto"
							@click="onAppointment"
						/>
						<UButton :label="t('pages.newSale')" icon="i-heroicons-plus" color="success" class="min-h-11 w-full justify-center sm:w-auto" @click="onOrder" />
					</div>
				</div>
			</UCard>

			<!-- Two-column: Profile Info + Tabs -->
			<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
				<!-- Left: Profile Info -->
				<UCard class="lg:col-span-1">
					<template #header>
						<h2 class="text-base font-semibold text-default">
							{{ t('pages.profileInfo') }}
						</h2>
					</template>
					<dl class="space-y-3 text-sm">
						<div>
							<dt class="text-muted">{{ t('common.name') }}</dt>
							<dd class="font-medium text-default mt-0.5">{{ current_customer.name || '—' }}</dd>
						</div>
						<div>
							<dt class="text-muted">{{ t('common.phoneNo') }}</dt>
							<dd class="font-medium text-default mt-0.5">{{ phoneDisplay || '—' }}</dd>
						</div>
						<div>
							<dt class="text-muted">{{ t('table.email') }}</dt>
							<dd class="font-medium text-default mt-0.5">{{ current_customer.email_address || '—' }}</dd>
						</div>
						<div>
							<dt class="text-muted">{{ t('pages.joined') }}</dt>
							<dd class="font-medium text-default mt-0.5">{{ joinedDisplay }}</dd>
						</div>
						<div>
							<dt class="text-muted">{{ t('pages.lastTransaction') }}</dt>
							<dd class="font-medium text-default mt-0.5">{{ lastActivityDisplay }}</dd>
						</div>
					</dl>
				</UCard>

				<!-- Right: Tabs -->
				<UCard class="min-w-0 lg:col-span-2">
					<UTabs
						v-model="activeTab"
						:items="tabItems"
						class="w-full min-w-0"
						:ui="{ list: 'max-lg:w-full max-lg:overflow-x-auto', trigger: 'max-lg:min-h-11 max-lg:shrink-0' }"
					>
						<!-- Overview -->
						<template #overview>
							<div class="space-y-6 py-2">
								<div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
									<UCard class="bg-elevated/50">
										<p class="text-sm text-muted">{{ t('pages.dashboardStatsOrders') }}</p>
										<p class="text-2xl font-bold text-default mt-1">{{ totalOrdersCount }}</p>
									</UCard>
									<UCard class="bg-elevated/50">
										<p class="text-sm text-muted">{{ t('nav.appointments') }}</p>
										<p class="text-2xl font-bold text-default mt-1">{{ totalAppointmentsCount }}</p>
									</UCard>
									<UCard class="bg-elevated/50">
										<p class="text-sm text-muted">{{ t('pages.totalSpend') }}</p>
										<p class="text-2xl font-bold text-success mt-1">
											{{ formatCurrency(current_customer.total_spent ?? 0, 'MYR') }}
										</p>
									</UCard>
								</div>
							</div>
						</template>

						<!-- Customer insights -->
						<!-- <template #insights>
							<div class="py-2">
								<CustomerInsightsPanel
									:customer-no="custNo"
									:insights="current_customer?.insights ?? []"
									:processing="processing"
									@add="handleAddInsight"
									@remove="handleRemoveInsight"
								/>
							</div>
						</template> -->

						<!-- Appointments -->
						<template #appointments>
							<div class="py-2">
								<div
									ref="appointmentsList"
									:class="historyScrollClass"
									role="region"
									:aria-label="t('nav.appointments')"
									:tabindex="pagedCustomerAppointments.length ? 0 : undefined"
								>
									<div v-if="appointmentsLoading" class="space-y-2 lg:hidden" role="status">
										<span class="sr-only">{{ t('common.loading') }}</span>
										<USkeleton v-for="index in 3" :key="index" class="h-16 w-full" />
									</div>
									<div v-else-if="!pagedCustomerAppointments.length" class="flex flex-col items-center justify-center gap-3 py-12 lg:hidden">
										<UIcon name="i-heroicons-calendar-days" class="h-16 w-16 text-neutral-300" />
										<div class="text-center">
											<p class="font-medium text-default">{{ t('pages.noAppointmentsFoundForCustomer') }}</p>
											<p class="mt-1 max-w-sm text-sm text-muted">{{ t('pages.noAppointmentsFoundForCustomerDescription') }}</p>
										</div>
									</div>
									<ul v-else class="divide-y divide-default border-y border-default lg:hidden">
										<li v-for="{ appointment, date, time } in mobileAppointments" :key="appointment.code" class="space-y-2 py-3">
											<div class="flex items-start justify-between gap-2">
												<div class="min-w-0 space-y-0.5 wrap-anywhere">
													<p class="text-sm font-medium text-highlighted">{{ appointment.appt_desc || t('pages.noDescription') }}</p>
													<p class="text-xs text-muted">{{ appointment.code }}</p>
												</div>
												<UBadge :color="getAppointmentStatusColor(appointment.status)" variant="subtle" class="shrink-0">
													{{ t('options.' + appointment.status.toLowerCase()) }}
												</UBadge>
											</div>
											<div class="space-y-0.5 tabular-nums">
												<p class="text-sm font-medium leading-5 text-default">{{ date }}</p>
												<p v-if="time" class="text-sm leading-5 text-muted">{{ time }}</p>
												<p v-if="appointment.duration != null" class="text-xs text-muted">
													{{ t('pages.durationMinutes', { n: appointment.duration }) }}
												</p>
											</div>
										</li>
									</ul>
									<UTable
										class="hidden lg:block"
										:data="pagedCustomerAppointments"
										:columns="appointmentColumns"
										:loading="appointmentsLoading"
										sticky="header"
										:ui="historyTableUi"
									>
										<template #empty>
											<div class="flex flex-col items-center justify-center py-12 gap-3">
												<UIcon name="i-heroicons-calendar-days" class="w-16 h-16 text-neutral-300" />
												<div class="text-center">
													<p class="font-medium text-default">{{ t('pages.noAppointmentsFoundForCustomer') }}</p>
													<p class="text-sm text-muted mt-1 max-w-sm">
														{{ t('pages.noAppointmentsFoundForCustomerDescription') }}
													</p>
												</div>
											</div>
										</template>
									</UTable>
								</div>
								<div v-if="customer_appointments.length > appointmentsPagination.page_size" class="flex justify-end pt-4">
									<ZPagination
										:page="appointmentsPagination.current_page"
										:items-per-page="appointmentsPagination.page_size"
										:total="customer_appointments.length"
										@update:page="updateAppointmentsPage"
									/>
								</div>
							</div>
						</template>

						<!-- Orders -->
						<template #orders>
							<div class="py-2">
								<div
									ref="ordersList"
									:class="historyScrollClass"
									role="region"
									:aria-label="t('nav.orders')"
									:tabindex="pagedCustomerOrders.length ? 0 : undefined"
								>
									<div v-if="loading && !pagedCustomerOrders.length" class="space-y-2 lg:hidden" role="status">
										<span class="sr-only">{{ t('common.loading') }}</span>
										<USkeleton v-for="index in 3" :key="index" class="h-16 w-full" />
									</div>
									<div v-else-if="!pagedCustomerOrders.length" class="flex flex-col items-center justify-center gap-3 py-12 lg:hidden">
										<UIcon name="i-heroicons-shopping-cart" class="h-16 w-16 text-neutral-300" />
										<div class="text-center">
											<p class="font-medium text-default">{{ t('pages.noOrdersFoundForCustomer') }}</p>
											<p class="mt-1 max-w-sm text-sm text-muted">{{ t('pages.noOrdersFoundForCustomerDescription') }}</p>
										</div>
									</div>
									<ul v-else class="divide-y divide-default border-y border-default lg:hidden">
										<li v-for="order in pagedCustomerOrders" :key="`${order.type}:${order.order_no}`">
											<ZRecordLink :to="`/orders/${encodeURIComponent(order.order_no)}?type=${order.type}`">
												<span class="block text-sm font-bold text-highlighted">#{{ order.order_no }}</span>
												<span class="block text-xs text-muted">{{ formatOrderDate(order) }}</span>
												<span class="block text-sm text-muted wrap-anywhere">{{ formatOrderItemsSummary(order.items) }}</span>
												<template #trailing>
													<UBadge v-if="order.status" :color="getOrderStatusColor(order.status) ?? 'neutral'" variant="subtle" class="whitespace-normal">
														{{ getOrderStatusOption(t, order.status)?.label ?? order.status }}
													</UBadge>
													<span class="text-sm font-medium tabular-nums">
														{{ formatCurrency(order.net_total ?? 0, order.currency?.code ?? 'MYR') }}
													</span>
												</template>
											</ZRecordLink>
										</li>
									</ul>
									<UTable
										class="hidden lg:block"
										:data="pagedCustomerOrders"
										:columns="orderColumns"
										:loading="loading"
										sticky="header"
										:ui="historyTableUi"
										@select="selectOrder"
									>
										<template #empty>
											<div class="flex flex-col items-center justify-center py-12 gap-3">
												<UIcon name="i-heroicons-shopping-cart" class="w-16 h-16 text-neutral-300" />
												<div class="text-center">
													<p class="font-medium text-default">{{ t('pages.noOrdersFoundForCustomer') }}</p>
													<p class="text-sm text-muted mt-1 max-w-sm">
														{{ t('pages.noOrdersFoundForCustomerDescription') }}
													</p>
												</div>
											</div>
										</template>
									</UTable>
								</div>
								<div v-if="customer_orders.length > ordersPagination.page_size" class="flex justify-end pt-4">
									<ZPagination
										:page="ordersPagination.current_page"
										:items-per-page="ordersPagination.page_size"
										:total="customer_orders.length"
										@update:page="updateOrdersPage"
									/>
								</div>
							</div>
						</template>

						<!-- Invoices -->
						<!-- <template #invoices>
							<div class="py-2">
								<p class="text-sm text-muted">{{ t('pages.noInvoicesFound') }}</p>
							</div>
						</template> -->
					</UTabs>
				</UCard>
			</div>
		</div>
	</ZPagePanel>
</template>

<script lang="ts" setup>
import type { TableRow } from '@nuxt/ui';
import { formatCurrency } from 'yeppi-common';
import type { ItemModel } from '~/utils/models';
import { getAppointmentStatusColor, getOrderStatusColor, getOrderStatusOption } from '~/utils/options';
import { getCustomerAppointmentColumns, getCustomerOrderHistoryColumns } from '~/utils/table-columns';
import { formatCustomerAppointmentSchedule } from '~/utils/table-columns/customer-appointment';
import type { Appointment } from '~/utils/types/appointment';
import type { OrderHistory } from '~/utils/types/order-history';
import type { CustomerInsightKey, CustomerInsightConfidence, CustomerInsightSeverity } from 'yeppi-common';
import { customerInsightTraitOptions } from '~/utils/options/customer-insights';

const route = useRoute();
const custNo = computed(() => String(route.params.customer_no ?? ''));
const customer_not_found = ref(false);
const customerStore = useCustomerStore();
const appointmentStore = useAppointmentStore();
const { loading, current_customer, customer_orders } = storeToRefs(customerStore);
const { t } = useI18n();

useHead({ title: () => t('pages.customerDetailTitle') });

const pageTitle = computed(() => {
	const c = current_customer.value;
	return c ? c.name || c.customer_no : t('pages.customerDetailTitle');
});

const phoneDisplay = computed(() => {
	const c = current_customer.value;
	if (!c?.dial_code && !c?.phone_no) return '';
	if (c?.dial_code && c?.phone_no) return `(${c.dial_code}) ${c.phone_no}`;
	return c?.dial_code ? `(${c.dial_code})` : c.phone_no;
});

const joinedDisplay = computed(() => {
	const c = current_customer.value;
	const d = c?.created_at;
	if (!d) return '—';
	try {
		const date = typeof d === 'string' ? new Date(d) : d;
		return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
	} catch {
		return '—';
	}
});

const lastActivityDisplay = computed(() => {
	const c = current_customer.value;
	const d = c?.last_transaction;
	if (!d) return '—';
	try {
		const date = typeof d === 'string' ? new Date(d) : d;
		return new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(date);
	} catch {
		return '—';
	}
});

const activeTab = ref('overview');
const tabItems = computed(() => [
	{ label: t('pages.overview'), value: 'overview', slot: 'overview' },
	// { label: t('pages.customerInsights.title'), value: 'insights', slot: 'insights' },
	{ label: t('nav.appointments'), value: 'appointments', slot: 'appointments' },
	{ label: t('nav.orders'), value: 'orders', slot: 'orders' },
	// { label: t('pages.invoices'), value: 'invoices', slot: 'invoices' },
]);

const totalOrdersCount = computed(() => customer_orders.value.length);
const totalAppointmentsCount = ref(0);
const customer_appointments = ref<Appointment[]>([]);
const appointmentsLoading = computed(() => appointmentStore.loading);

const historyScrollClass =
	'max-h-[min(50dvh,32rem)] overflow-y-auto overscroll-y-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary';
const historyTableUi = { root: 'overflow-visible', th: 'px-2 xl:px-4', td: 'px-2 align-top xl:px-4' };

const appointmentColumns = computed(() => getCustomerAppointmentColumns(t));

const appointmentsPagination = reactive({
	current_page: 1,
	page_size: 10,
});

const pagedCustomerAppointments = computed(() => {
	const start = (appointmentsPagination.current_page - 1) * appointmentsPagination.page_size;
	const end = start + appointmentsPagination.page_size;
	return customer_appointments.value.slice(start, end);
});

const appointmentsList = useTemplateRef<HTMLElement>('appointmentsList');

const updateAppointmentsPage = (page: number) => {
	appointmentsPagination.current_page = page;
	appointmentsList.value?.scrollTo({ top: 0 });
};

const mobileAppointments = computed(() =>
	pagedCustomerAppointments.value.map((appointment) => ({ appointment, ...formatCustomerAppointmentSchedule(appointment) })),
);

const formatOrderDate = (order: OrderHistory): string => {
	const value = order.order_date_time;
	if (!value) return '—';
	try {
		const date = typeof value === 'string' ? new Date(value) : value;
		return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
	} catch {
		return String(value);
	}
};

const formatOrderItemsSummary = (items: ItemModel[] | undefined): string => {
	if (!items?.length) return '—';
	return items.map((i) => (i.qty > 1 ? `${i.prod_name} (${i.qty}x)` : i.prod_name)).join(', ');
};

const orderColumns = computed(() => getCustomerOrderHistoryColumns(t, formatOrderItemsSummary));

const ordersPagination = reactive({
	current_page: 1,
	page_size: 10,
});

const pagedCustomerOrders = computed(() => {
	const start = (ordersPagination.current_page - 1) * ordersPagination.page_size;
	const end = start + ordersPagination.page_size;
	return customer_orders.value.slice(start, end);
});

const ordersList = useTemplateRef<HTMLElement>('ordersList');

const updateOrdersPage = (page: number) => {
	ordersPagination.current_page = page;
	ordersList.value?.scrollTo({ top: 0 });
};

const selectOrder = (_e: Event, row: TableRow<OrderHistory>) => {
	const order = row.original;
	if (!order?.order_no) return;

	navigateTo(`/orders/${encodeURIComponent(order.order_no)}?type=${order.type}`);
};

const handleAddInsight = async (payload: { key: CustomerInsightKey; note?: string; confidence?: string; severity?: string }) => {
	const trait = customerInsightTraitOptions(t).find((item) => item.value === payload.key);
	if (!trait) return;

	await customerStore.addCustomerInsight(custNo.value, {
		key: payload.key,
		category: trait.category,
		note: payload.note,
		confidence: payload.confidence as CustomerInsightConfidence | undefined,
		severity: payload.severity as CustomerInsightSeverity | undefined,
	});
};

const onOrder = () => {
	const customer = current_customer.value;
	if (!customer) return;
	navigateTo({
		path: '/orders/create',
		query: {
			dial_code: customer.dial_code ?? '',
			phone_no: customer.phone_no ?? '',
			name: customer.name ?? '',
			email: customer.email_address ?? '',
		},
	});
};

const onAppointment = () => {
	const customer = current_customer.value;
	if (!customer) return;
	navigateTo({
		path: '/appointments/create',
		query: {
			dial_code: customer.dial_code ?? '',
			phone_no: customer.phone_no ?? '',
			name: customer.name ?? '',
			email: customer.email_address ?? '',
		},
	});
};

onBeforeMount(async () => {
	const [customer, orders, appointments] = await Promise.all([
		customerStore.getCustomer(custNo.value),
		customerStore.getCustomerOrders(custNo.value),
		appointmentStore.getAppointmentsByCustomer(custNo.value),
	]);
	if (!customer) {
		customer_not_found.value = true;
		return;
	}

	current_customer.value = customer;
	customer_orders.value = orders ?? [];
	customer_appointments.value = appointments ?? [];
	totalAppointmentsCount.value = customer_appointments.value.length;
});

watch(
	() => customer_orders.value.length,
	(total) => {
		const maxPage = Math.max(1, Math.ceil(total / ordersPagination.page_size));
		if (ordersPagination.current_page > maxPage) {
			ordersPagination.current_page = 1;
		}
	},
);

watch(
	() => customer_appointments.value.length,
	(total) => {
		const maxPage = Math.max(1, Math.ceil(total / appointmentsPagination.page_size));
		if (appointmentsPagination.current_page > maxPage) {
			appointmentsPagination.current_page = 1;
		}
	},
);
</script>
