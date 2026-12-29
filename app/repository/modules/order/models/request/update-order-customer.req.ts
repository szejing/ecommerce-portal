import type { CustomerModel } from '~/utils/models/customer.model';

export type UpdateOrderCustomerReq = Pick<CustomerModel, 'customer_no' | 'name' | 'phone_no' | 'email_address'> &
	Partial<Pick<CustomerModel, 'dial_code' | 'shipping_address' | 'billing_address'>>;
