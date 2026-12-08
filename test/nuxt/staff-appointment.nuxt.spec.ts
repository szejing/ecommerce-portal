import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { useNuxtApp } from '#app';
import CreateAppointment from '~/pages/appointments/create.vue';
import PaymentQr from '~/components/Z/Modal/Appointment/PaymentQr.vue';
import CounterSaleCatalogue from '~/components/Z/Modal/Order/CounterSaleCatalogue.vue';

const overlayOpen = vi.fn();
mockNuxtImport('useOverlay', () => () => ({ create: () => ({ open: overlayOpen }) }));

const appointmentRouteQuery: Record<string, string> = {};
mockNuxtImport('useRoute', () => () => ({
	path: '/appointments/create',
	fullPath: '/appointments/create',
	query: appointmentRouteQuery,
}));

const modalStub = { template: '<div><slot name="body" /><slot name="footer" /></div>' };
afterEach(() => {
	for (const key of Object.keys(appointmentRouteQuery)) delete appointmentRouteQuery[key];
	overlayOpen.mockReset();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

async function openPaymentReview() {
	const wrapper = await mountSuspended(CreateAppointment, { global: { stubs: { ZPagePanel: { template: '<main><slot /></main>' } } } });
	async function click(label: string) {
		const findButton = () => {
			const buttons = wrapper.findAll('button');
			return buttons.find((item) => item.text().trim() === label) ?? buttons.find((item) => item.text().includes(label));
		};
		await vi.waitFor(() => expect(findButton(), label).toBeDefined());
		await findButton()!.trigger('click');
		await flushPromises();
	}
	await click('Choose service');
	await click('09:00');
	await click('Next');
	await click('Find a customer');
	await click('Next');
	return { wrapper, click };
}

describe('staff appointment entry', () => {
	it.each([0, 100])('creates a confirmed booking with a staff collection of RM%s', async (collection) => {
		const api = useNuxtApp().$api;
		overlayOpen.mockReturnValueOnce({ result: Promise.resolve({ product: { code: 'SERVICE', name: 'Service', metadata: { requires_booking: true } } }) });
		overlayOpen.mockReturnValueOnce({ result: Promise.resolve({ name: 'Customer', dial_code: '60', phone_no: '123456789' }) });
		vi.spyOn(api.outlet, 'getMany').mockResolvedValue({ data: [] } as never);
		vi.spyOn(api.paymentMethod, 'getMany').mockResolvedValue({ data: [{ code: 'CASH', desc: 'Cash', type: 'CASH', is_active: true, currency_code: 'MYR' }] } as never);
		vi.spyOn(api.appointment, 'getMany').mockResolvedValue({ data: [] } as never);
		vi.spyOn(api.appointment, 'available').mockResolvedValue({ time_slots: [{ start_time: '09:00', end_time: '10:00', available: true }] });
		vi.spyOn(api.appointment, 'quoteStaff').mockResolvedValue({ subtotal: 100, tax: 0, total: 100, deposit_required_amt: 20, currency_code: 'MYR' });
		const create = vi.spyOn(api.appointment, 'createStaff').mockResolvedValue({ appointment_code: 'APPT-1', order_no: 'ORDER-1', payable_total: 100, received_amt: collection, outstanding_amt: 100 - collection });
		const { wrapper, click } = await openPaymentReview();
		expect((wrapper.get('input[type="number"]').element as HTMLInputElement).value).toBe('100');
		await wrapper.get('input[type="number"]').setValue(String(collection));
		await click(collection ? 'Record payment' : 'Create appointment');
		expect(create).toHaveBeenCalledWith(expect.objectContaining({ collection_amt: collection, collection_mode: collection ? 'offline' : 'none', customer: expect.objectContaining({ name: 'Customer', phone_no: '123456789' }), submission_id: expect.any(String) }));
		expect(wrapper.text()).toContain('Appointment confirmed');
		expect(wrapper.find('a[href="/appointments?code=APPT-1"]').exists()).toBe(true);
		wrapper.unmount();
	}, 12000);

	it('opens the QR with saved payment instructions and retries booking updates separately', async () => {
		const api = useNuxtApp().$api;
		overlayOpen.mockReturnValueOnce({ result: Promise.resolve({ product: { code: 'SERVICE', name: 'Service', metadata: { requires_booking: true } } }) });
		overlayOpen.mockReturnValueOnce({ result: Promise.resolve({ name: 'Customer', dial_code: '60', phone_no: '123456789' }) });
		overlayOpen.mockReturnValueOnce({ result: Promise.resolve() });
		vi.spyOn(api.outlet, 'getMany').mockResolvedValue({ data: [] } as never);
		vi.spyOn(api.paymentMethod, 'getMany').mockResolvedValue({ data: [
			{ code: 'STRIPE', desc: 'Stripe', type: 'CREDIT_CARD', provider_code: 'STRIPE', is_active: true, currency_code: 'MYR' },
			{ code: 'FIUUUSD', desc: 'Fiuu USD', type: 'CREDIT_CARD', provider_code: 'FIUU', is_active: true, currency_code: 'USD' },
			{ code: 'FIUUOFF', desc: 'Inactive Fiuu', type: 'CREDIT_CARD', provider_code: 'FIUU', is_active: false, currency_code: 'MYR' },
			{ code: 'FIUUFPX', desc: 'Fiuu FPX', type: 'FPX', provider_code: 'FIUU', is_active: true, currency_code: 'MYR' },
		] } as never);
		vi.spyOn(api.appointment, 'getMany').mockResolvedValue({ data: [] } as never);
		vi.spyOn(api.appointment, 'available').mockResolvedValue({ time_slots: [{ start_time: '09:00', end_time: '10:00', available: true }] });
		vi.spyOn(api.appointment, 'quoteStaff').mockResolvedValue({ subtotal: 100, tax: 0, total: 100, deposit_required_amt: 20, currency_code: 'MYR' });
		const booking = {
			appointment_code: 'APPT-1',
			order_no: 'ORDER-1',
			payable_total: 100,
			received_amt: 0,
			outstanding_amt: 100,
			collection_mode: 'link' as const,
			collection_amt: 20,
			currency_code: 'MYR',
			payment_method: 'FIUUSAVED',
		};
		const create = vi.spyOn(api.appointment, 'createStaff').mockResolvedValue({ ...booking, notification_error: 'Booking update failed' });
		const retry = vi.spyOn(api.appointment, 'retryNotifications').mockResolvedValue(booking);

		const { wrapper, click } = await openPaymentReview();
		expect(wrapper.text()).toContain('Fiuu FPX');
		await click('Generate payment link');
		expect(create).toHaveBeenCalledWith(expect.objectContaining({ collection_amt: 100, collection_mode: 'link', payment_method: 'FIUUFPX' }));
		expect(overlayOpen).toHaveBeenLastCalledWith(expect.objectContaining({ amount: 20, paymentMethod: 'FIUUSAVED', currencyCode: 'MYR' }));
		await click('Retry booking updates');
		expect(retry).toHaveBeenCalledWith('APPT-1');
		expect(create).toHaveBeenCalledTimes(1);
		expect(wrapper.text()).not.toContain('Booking update failed');
		wrapper.unmount();
	}, 12000);

	it('prefills the customer step from the customer page query', async () => {
		const api = useNuxtApp().$api;
		overlayOpen.mockReturnValueOnce({ result: Promise.resolve({ product: { code: 'SERVICE', name: 'Service', metadata: { requires_booking: true } } }) });
		vi.spyOn(api.outlet, 'getMany').mockResolvedValue({ data: [] } as never);
		vi.spyOn(api.paymentMethod, 'getMany').mockResolvedValue({ data: [] } as never);
		vi.spyOn(api.appointment, 'getMany').mockResolvedValue({ data: [] } as never);
		vi.spyOn(api.appointment, 'available').mockResolvedValue({ time_slots: [{ start_time: '09:00', end_time: '10:00', available: true }] });
		Object.assign(appointmentRouteQuery, {
			name: 'Ada Tan',
			dial_code: '60',
			phone_no: '123456789',
			email: 'ada@example.com',
		});
		const wrapper = await mountSuspended(CreateAppointment, {
			global: { stubs: { ZPagePanel: { template: '<main><slot /></main>' } } },
		});
		expect(wrapper.text()).toContain('Ada Tan');
		expect(wrapper.text()).toContain('+60 123456789');
		const choose = wrapper.findAll('button').find((button) => button.text().includes('Choose service'));
		await choose!.trigger('click');
		await flushPromises();
		const slot = wrapper.findAll('button').find((button) => button.text().includes('09:00'));
		await slot!.trigger('click');
		await flushPromises();
		const next = wrapper.findAll('button').find((button) => button.text() === 'Next');
		await next!.trigger('click');
		await flushPromises();
		const inputs = wrapper.findAll('input');
		expect((inputs[0]?.element as HTMLInputElement).value).toBe('Ada Tan');
		expect(wrapper.text()).toContain('+60');
		expect(inputs.some((input) => (input.element as HTMLInputElement).value === '123456789')).toBe(true);
		expect(inputs.some((input) => (input.element as HTMLInputElement).value === 'ada@example.com')).toBe(true);
		expect(overlayOpen).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	}, 12000);

	it('retains the schedule step and displays a schedule error on empty submission', async () => {
		const create = vi.spyOn(useNuxtApp().$api.appointment, 'createStaff');
		vi.spyOn(useNuxtApp().$api.appointment, 'getMany').mockResolvedValue({ data: [] } as never);
		const wrapper = await mountSuspended(CreateAppointment, { global: { stubs: { ZPagePanel: { template: '<main><slot /></main>' } } } });
		const next = wrapper.findAll('button').find((button) => button.text() === 'Next');
		expect(next).toBeDefined();
		await next!.trigger('click');
		await flushPromises();
		expect(wrapper.text()).toContain('Choose a service, a valid quantity and an available time.');
		expect(wrapper.find('[role="alert"]').exists()).toBe(true);
		expect(create).not.toHaveBeenCalled();
		wrapper.unmount();
	}, 12000);

	it('shows booked slots with the existing customer and keeps them unselectable', async () => {
		const api = useNuxtApp().$api;
		overlayOpen.mockReturnValueOnce({ result: Promise.resolve({ product: { code: 'SERVICE', name: 'Service', metadata: { requires_booking: true } } }) });
		vi.spyOn(api.outlet, 'getMany').mockResolvedValue({ data: [] } as never);
		const bookedStart = new Date();
		bookedStart.setHours(23, 0, 0, 0);
		const bookedEnd = new Date();
		bookedEnd.setHours(23, 59, 0, 0);
		vi.spyOn(api.appointment, 'getMany').mockResolvedValue({
			data: [{ code: 'APPT-BOOKED', customer_name: 'Booked Customer', status: 'confirmed', start_date_time: bookedStart, end_date_time: bookedEnd }],
		} as never);
		vi.spyOn(api.appointment, 'available').mockResolvedValue({
			time_slots: [
				{ start_time: '23:00', end_time: '23:59', available: false },
				{ start_time: '09:00', end_time: '10:00', available: true },
			],
		});
		const wrapper = await mountSuspended(CreateAppointment, { global: { stubs: { ZPagePanel: { template: '<main><slot /></main>' } } } });
		const choose = wrapper.findAll('button').find((button) => button.text().includes('Choose service'));
		expect(choose).toBeDefined();
		await choose!.trigger('click');
		await flushPromises();
		expect(wrapper.text()).toContain('Booked Customer');
		expect(wrapper.text()).toContain('Booked');
		expect(wrapper.findAll('button').some((button) => button.text().includes('23:00'))).toBe(false);
		wrapper.unmount();
	}, 12000);
});

describe('service catalogue request', () => {
	it('requests services by type_id query param, not a type_id OData filter', async () => {
		const getMany = vi.spyOn(useNuxtApp().$api.product, 'getMany').mockResolvedValue({ 'data': [], '@odata.count': 0 } as never);
		const wrapper = await mountSuspended(CounterSaleCatalogue, {
			props: { servicesOnly: true },
			global: { stubs: { UModal: modalStub } },
		});
		await flushPromises();
		expect(getMany).toHaveBeenCalledWith(expect.objectContaining({ type_id: 2, $filter: 'is_active eq true' }));
		expect(getMany.mock.calls[0]?.[0]?.$filter).not.toContain('type_id');
		wrapper.unmount();
	});

	it('does not scope the counter sale catalogue by type', async () => {
		const getMany = vi.spyOn(useNuxtApp().$api.product, 'getMany').mockResolvedValue({ 'data': [], '@odata.count': 0 } as never);
		const wrapper = await mountSuspended(CounterSaleCatalogue, {
			global: { stubs: { UModal: modalStub } },
		});
		await flushPromises();
		expect(getMany).toHaveBeenCalledWith(expect.not.objectContaining({ type_id: expect.anything() }));
		wrapper.unmount();
	});
});

describe('staff appointment payment QR', () => {
	it('checks an existing request before sharing it and regenerates an expired link on retry', async () => {
		const api = useNuxtApp().$api.appointment;
		const status = vi.spyOn(api, 'paymentStatus').mockResolvedValue({ status: 'expired', amount: 20, received_amt: 0, outstanding_amt: 100 });
		const link = vi.spyOn(api, 'paymentLink').mockResolvedValue({ payment_request_id: 'replacement', checkout_url: 'https://example.com/new', amount: 20 });
		const wrapper = await mountSuspended(PaymentQr, {
			props: {
				appointment: {
					appointment_code: 'APPT-1', order_no: 'ORDER-1', payable_total: 100, received_amt: 0, outstanding_amt: 100,
					payment_request_id: 'expired-request', checkout_url: 'https://example.com/old',
				},
				amount: 20,
				paymentMethod: 'FIUU',
				currencyCode: 'MYR',
			},
			global: { stubs: { UModal: modalStub } },
		});
		await flushPromises();
		expect(status).toHaveBeenCalledWith('APPT-1', 'expired-request');
		expect(wrapper.find('img').exists()).toBe(false);
		expect(link).not.toHaveBeenCalled();
		await wrapper.findAll('button').find((button) => button.text() === 'Retry')!.trigger('click');
		await vi.waitFor(() => expect(wrapper.find('a[href="https://example.com/new"]').exists()).toBe(true));
		expect(link).toHaveBeenCalledWith('APPT-1', { amount: 20, payment_method: 'FIUU' });
		wrapper.unmount();
	});

	it('settles a paid partial request while the order still has an outstanding balance', async () => {
		const api = useNuxtApp().$api.appointment;
		vi.spyOn(api, 'paymentLink').mockResolvedValue({ payment_request_id: 'request-1', checkout_url: 'https://example.com/pay', amount: 20 });
		const status = vi.spyOn(api, 'paymentStatus').mockResolvedValue({ status: 'paid', amount: 20, received_amt: 20, outstanding_amt: 80 });
		const wrapper = await mountSuspended(PaymentQr, {
			props: {
				appointment: { appointment_code: 'APPT-1', order_no: 'ORDER-1', payable_total: 100, received_amt: 0, outstanding_amt: 100 },
				amount: 20,
				paymentMethod: 'FIUU',
				currencyCode: 'MYR',
			},
			global: { stubs: { UModal: modalStub } },
		});
		await vi.waitFor(() => expect(wrapper.find('img').exists()).toBe(true));
		await vi.waitFor(() => expect(status).toHaveBeenCalledWith('APPT-1', 'request-1'), { timeout: 6500, interval: 100 });
		expect(wrapper.emitted('refresh')?.[0]).toEqual([{ status: 'paid', amount: 20, received_amt: 20, outstanding_amt: 80 }]);
		expect(wrapper.text()).toContain('Payment confirmed');
		wrapper.unmount();
	}, 12000);
});
