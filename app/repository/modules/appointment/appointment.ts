import type { StaffAppointmentRequest } from './models/request/staff-appointment.req';
import type {
	StaffAppointmentQuote,
	StaffAppointmentResult,
	StaffAppointmentPaymentLinkResp,
	StaffAppointmentPaymentStatusResp,
	AppointmentAvailability,
} from './models/response/staff-appointment.resp';
import HttpFactory from '../../factory';
import MerchantRoutes from '../../routes.client';
import type { AppointmentStatus } from 'yeppi-common';

export type MyAppointment = {
	code: string;
	status: AppointmentStatus;
	start_date_time: string;
	end_date_time?: string | null;
	appt_desc?: string | null;
	customer_name?: string | null;
	customer_phone?: string | null;
	customer_dial_code?: string | null;
};

import type { CreateAppointmentReq } from './models/request/create-appointment.req';
import type { UpdateAppointmentReq } from './models/request/update-appointment.req';
import type { AppointmentResp } from './models/response/appointment.resp';
import type { BaseODataReq } from '~/repository/base/base.req';
import type { BaseODataResp } from '~/repository/base/base.resp';
import type { Appointment } from '~/utils/types/appointment';

class AppointmentModule extends HttpFactory {
	private RESOURCE = MerchantRoutes.Appointments;

	getMine(query: { limit: number; offset: number }) {
		return this.call<{ appointments: MyAppointment[]; total: number }>({
			method: 'GET',
			url: MerchantRoutes.MyAppointments.Many(),
			query,
		});
	}

	getMineByCode(code: string) {
		return this.call<{ appointment: MyAppointment }>({ method: 'GET', url: MerchantRoutes.MyAppointments.Single(code) });
	}

	async retryNotifications(appointmentCode: string) {
		return this.call<StaffAppointmentResult>({
			method: 'POST',
			url: `${this.RESOURCE.Single(encodeURIComponent(appointmentCode))}/notifications`,
			body: {},
		});
	}

	async paymentLink(code: string, body: { amount: number; payment_method: string }) {
		return this.call<StaffAppointmentPaymentLinkResp>({
			method: 'POST',
			url: `${this.RESOURCE.Single(encodeURIComponent(code))}/payment-link`,
			body,
		});
	}

	async paymentStatus(code: string, payment_request_id: string) {
		return this.call<StaffAppointmentPaymentStatusResp>({
			method: 'GET',
			url: `${this.RESOURCE.Single(encodeURIComponent(code))}/payment-status`,
			query: { payment_request_id },
		});
	}

	async quoteStaff(body: StaffAppointmentRequest) {
		return this.call<StaffAppointmentQuote>({ method: 'POST', url: this.RESOURCE.Quote(), body });
	}

	async createStaff(body: StaffAppointmentRequest) {
		return this.call<StaffAppointmentResult>({ method: 'POST', url: this.RESOURCE.Create(), body });
	}

	async available(item_code: string, date: string) {
		return this.call<AppointmentAvailability>({ method: 'GET', url: this.RESOURCE.Available(), query: { item_code, date } });
	}

	async getMany(query: BaseODataReq): Promise<BaseODataResp<Appointment>> {
		return await this.call<BaseODataResp<Appointment>>({
			method: 'GET',
			url: `${this.RESOURCE.Many()}`,
			query,
		});
	}

	async getSingle(code: string) {
		return await this.call<any>({
			method: 'GET',
			url: `${this.RESOURCE.Single(code)}`,
		});
	}

	assignStaff(code: string, staffId: string) {
		return this.call<AppointmentResp>({
			method: 'PATCH',
			url: `${this.RESOURCE.Single(encodeURIComponent(code))}/assign-staff`,
			body: { staff_id: staffId },
		});
	}

	async create(appointment: CreateAppointmentReq): Promise<AppointmentResp> {
		return await this.call<AppointmentResp>({
			method: 'POST',
			url: `${this.RESOURCE.Create()}`,
			body: appointment,
		});
	}

	async update(code: string, appointment: UpdateAppointmentReq): Promise<AppointmentResp> {
		return await this.call<AppointmentResp>({
			method: 'PATCH',
			url: `${this.RESOURCE.Update(code)}`,
			body: appointment,
		});
	}

	async delete(code: string): Promise<AppointmentResp> {
		return await this.call<AppointmentResp>({
			method: 'DELETE',
			url: `${this.RESOURCE.Delete(code)}`,
		});
	}

	async restore(code: string): Promise<AppointmentResp> {
		return await this.call<any>({
			method: 'PATCH',
			url: `${this.RESOURCE.Restore(code)}`,
		});
	}

	async getByCustomer(customer_no: string, queryParams: BaseODataReq): Promise<BaseODataResp<Appointment>> {
		return await this.call<BaseODataResp<Appointment>>({
			method: 'GET',
			url: `${this.RESOURCE.GetByCustomer(customer_no)}`,
			query: queryParams,
		});
	}
}

export default AppointmentModule;
