import { z } from 'zod';

type TranslateFn = (key: string) => string;
function AddressValidation(t: TranslateFn) {
	const required = (key: string) => z.string({ message: t(key) }).trim().min(1, t(key));
	return z.object({
		address1: required('validation.outlet.address1Required'),
		address2: z.string().nullish().transform((value) => value ?? undefined),
		address3: z.string().nullish().transform((value) => value ?? undefined),
		city: required('validation.outlet.cityRequired'),
		postal_code: required('validation.outlet.postalCodeRequired'),
		state: required('validation.outlet.stateRequired'),
		country_code: required('validation.outlet.countryCodeRequired'),
	});
}

export function UpdateOrderCustomerValidation(t: TranslateFn) {
	const Address = AddressValidation(t);
	return z.object({
		customer_no: z.string(),
		name: z.string({ message: t('validation.order.customerNameRequired') }).trim().min(1, t('validation.order.customerNameRequired')),
		email_address: z.string().trim().email(t('validation.order.emailInvalid')),
		phone_no: z.string({ message: t('validation.order.phoneNoRequired') }).trim().min(1, t('validation.order.phoneNoRequired')),
		dial_code: z.string().regex(/^[1-9]\d{0,2}$/).optional(),
		shipping_address: Address.optional(),
		billing_address: Address.optional(),
	});
}
