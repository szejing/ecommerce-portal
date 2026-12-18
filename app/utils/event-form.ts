import { parseAbsolute, parseDateTime, toCalendarDateTime } from '@internationalized/date';
import { EventAddonQuantityMode, EventAddonRequirement, ProductStatus, ProductType, type EventStatus, type ParticipantInformationPolicy } from 'yeppi-common';
import type {
	EventAddonConfiguration,
	EventCreate,
	EventDetailsForm,
	EventScheduleField,
	EventTicketTypeInput,
	EventUpdate,
} from '~/utils/types/form/event-creation';
import type { Product } from '~/utils/types/product';

export type { EventDetailsForm, EventScheduleField, EventTicketTypeInput } from '~/utils/types/form/event-creation';

export type EventTicketType = {
	id: string;
	name: string;
	description: string;
	currency_code: string;
	price: number;
	early_bird_price: number | null;
	capacity?: number | null;
	entry_limit?: number;
	is_active: boolean;
};

export type EventTicketTypeDraft = EventTicketTypeInput & { key: string };

export type EventTicketTypeField = 'name' | 'description' | 'currency_code' | 'price' | 'early_bird_price' | 'capacity' | 'entry_limit';

export function ticketDescriptionPlain(value: string | null | undefined): string {
	return (value ?? '')
		.replace(/<[^>]*>/g, ' ')
		.replace(/&nbsp;/gi, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

export function blankEventTicketType(): EventTicketTypeInput {
	return { name: '', description: '', currency_code: 'MYR', price: 0, early_bird_price: null, is_active: true };
}

export function eventTicketTypeErrors(
	input: EventTicketTypeInput,
): Partial<Record<EventTicketTypeField, 'name' | 'description' | 'currency' | 'price' | 'earlyBird' | 'limit'>> {
	const errors: Partial<Record<EventTicketTypeField, 'name' | 'description' | 'currency' | 'price' | 'earlyBird' | 'limit'>> = {};
	const name = input.name.trim();
	if (!name || name.length > 200) errors.name = 'name';
	if (input.description.trim().length > 6000) errors.description = 'description';
	if (!/^[A-Za-z]{3}$/.test(input.currency_code.trim())) errors.currency_code = 'currency';
	if (!Number.isFinite(input.price) || input.price < 0) errors.price = 'price';
	if (input.early_bird_price != null && (!Number.isFinite(input.early_bird_price) || input.early_bird_price < 0 || input.early_bird_price > input.price)) {
		errors.early_bird_price = 'earlyBird';
	}
	for (const field of ['capacity', 'entry_limit'] as const) {
		const value = input[field];
		if (value != null && (!Number.isInteger(value) || value < 0 || value > 2147483647)) errors[field] = 'limit';
	}
	return errors;
}

export function eventTicketTypeBody(input: EventTicketTypeInput): EventTicketTypeInput {
	return {
		name: input.name.trim(),
		description: ticketDescriptionPlain(input.description) ? input.description.trim() : '',
		currency_code: input.currency_code.trim().toUpperCase(),
		price: input.price,
		early_bird_price: input.early_bird_price,
		...(input.capacity !== undefined && { capacity: input.capacity }),
		...(input.entry_limit !== undefined && { entry_limit: input.entry_limit }),
		is_active: input.is_active,
	};
}

export type EventAddonRow = {
	ticket_type_ids?: string[];
	product_code: string;
	position: number;
	composition: 'single' | 'fixed_combo';
	name: string;
	slug?: string;
	thumbnail_url: string | null;
	is_sellable: boolean;
	is_purchasable: boolean;
	price_types?: Array<{ currency_code: string; orig_sell_price: number; sale_price?: number | null }>;
	variants?: Array<{ variant_code: string; name?: string }>;
};

export type EventSponsor = {
	id: string;
	name: string;
	image_url: string;
	banner_url: string | null;
	website_url: string | null;
	details: string;
};

export type MerchantEvent = {
	sponsors?: EventSponsor[];
	id: string;
	name: string;
	description: string;
	livestream_url?: string | null;
	show_joining_count?: boolean;
	require_license_photo?: boolean;
	require_ic_no?: boolean;
	require_vehicle?: boolean;
	venue: string;
	latitude: number | null;
	longitude: number | null;
	timezone: string;
	starts_at: string;
	ends_at: string;
	sales_start: string;
	sales_end: string;
	early_bird_start: string | null;
	early_bird_end: string | null;
	participant_policy: ParticipantInformationPolicy | null;
	status: EventStatus;
	policy_url: string | null;
	thumbnail_url?: string | null;
	thumbnail_urls?: string[] | null;
	thumbnail?: { url?: string | null } | null;
	images?: Array<{ url?: string | null }> | null;
	ticket_types: EventTicketType[];
	addon_requirement?: EventAddonRequirement;
	addon_quantity_mode?: EventAddonQuantityMode;
	addons?: EventAddonRow[];
};

export type EventPolicyOption = { label: string; help?: string; value: EventDetailsForm['participant_policy'] };

export type EventDetailsSource = Partial<
	Pick<
		MerchantEvent,
		| 'name'
		| 'description'
		| 'livestream_url'
		| 'show_joining_count'
		| 'require_license_photo'
		| 'require_ic_no'
		| 'require_vehicle'
		| 'venue'
		| 'latitude'
		| 'longitude'
		| 'timezone'
		| 'participant_policy'
		| EventScheduleField
		| 'thumbnail_url'
		| 'thumbnail_urls'
		| 'thumbnail'
		| 'images'
	>
>;

export function eventInputDate(value: string | null | undefined, timezone: string) {
	return value ? toCalendarDateTime(parseAbsolute(value, timezone)).toString().slice(0, 16) : '';
}

const EVENT_SCHEDULE_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

export function readEventScheduleInput(value: string): { year: number; month: number; day: number; time: string } | null {
	const match = EVENT_SCHEDULE_INPUT.exec(value);
	if (!match) return null;
	return {
		year: Number(match[1]),
		month: Number(match[2]),
		day: Number(match[3]),
		time: `${match[4]}:${match[5]}`,
	};
}

export function writeEventScheduleInput(parts: { year: number; month: number; day: number }, time: string): string {
	const [rawHour = '00', rawMinute = '00'] = time.split(':');
	const hour = rawHour.replace(/\D/g, '').padStart(2, '0').slice(-2) || '00';
	const minute = rawMinute.replace(/\D/g, '').padStart(2, '0').slice(-2) || '00';
	const pad = (value: number, length: number) => String(value).padStart(length, '0');
	return `${pad(parts.year, 4)}-${pad(parts.month, 2)}-${pad(parts.day, 2)}T${hour}:${minute}`;
}

export function parseOptionalCoord(value: string | number | null | undefined): number | null {
	if (value === '' || value == null) return null;
	const parsed = typeof value === 'number' ? value : Number(value);
	return Number.isFinite(parsed) ? parsed : null;
}

export function defaultEventSalesStart(timezone: string) {
	return `${eventInputDate(new Date().toISOString(), timezone).slice(0, 10)}T00:00`;
}

export function initialEventDetailsForm(event?: EventDetailsSource | null): EventDetailsForm {
	const timezone = event?.timezone ?? 'Asia/Kuala_Lumpur';
	return {
		name: event?.name ?? '',
		venue: event?.venue ?? '',
		description: event?.description ?? '',
		livestream_url: event?.livestream_url ?? '',
		show_joining_count: event?.show_joining_count ?? false,
		require_license_photo: event?.require_license_photo ?? false,
		require_ic_no: event?.require_ic_no ?? false,
		require_vehicle: event?.require_vehicle ?? false,
		latitude: parseOptionalCoord(event?.latitude),
		longitude: parseOptionalCoord(event?.longitude),
		timezone,
		starts_at: eventInputDate(event?.starts_at, timezone),
		ends_at: eventInputDate(event?.ends_at, timezone),
		sales_start: event ? eventInputDate(event.sales_start, timezone) : defaultEventSalesStart(timezone),
		sales_end: eventInputDate(event?.sales_end, timezone),
		early_bird_start: event?.early_bird_end ? eventInputDate(event.sales_start, timezone) : '',
		early_bird_end: eventInputDate(event?.early_bird_end, timezone),
		participant_policy: event?.participant_policy ?? 'inherit',
	};
}

export function eventScheduleValue(form: EventDetailsForm, field: EventScheduleField, current?: EventDetailsSource | null) {
	const value = form[field];
	if (current && form.timezone === current.timezone && value === eventInputDate(current[field], current.timezone ?? form.timezone)) {
		return current[field] ?? null;
	}
	if (!value) return null;
	const isEnd = field === 'ends_at' || field === 'sales_end' || field === 'early_bird_end';
	const local = isEnd && value.endsWith('T23:59') ? `${value}:59.999` : value;
	return parseDateTime(local).toDate(form.timezone, 'reject').toISOString();
}

export function eventDetailsPayload(form: EventDetailsForm, thumbnailUrls: string[], current?: EventDetailsSource | null): EventUpdate {
	const salesStart = eventScheduleValue(form, 'sales_start', current);
	return {
		...form,
		livestream_url: form.livestream_url.trim() || null,
		thumbnail_urls: thumbnailUrls,
		starts_at: eventScheduleValue(form, 'starts_at', current),
		ends_at: eventScheduleValue(form, 'ends_at', current),
		sales_start: salesStart,
		sales_end: eventScheduleValue(form, 'sales_end', current),
		early_bird_start: form.early_bird_end ? salesStart : null,
		early_bird_end: eventScheduleValue(form, 'early_bird_end', current),
		participant_policy: form.participant_policy === 'inherit' ? null : form.participant_policy,
	};
}

export function eventCreatePayload(
	form: EventDetailsForm,
	thumbnailUrls: string[],
	ticketTypes: Array<EventTicketTypeInput & { key?: string }>,
	addonConfiguration?: EventAddonConfiguration,
): EventCreate {
	return {
		...eventDetailsPayload(form, thumbnailUrls),
		ticket_types: ticketTypes.map((ticket) => ({
			...eventTicketTypeBody(ticket),
			...(ticket.key && addonConfiguration?.addons.some((row) => row.ticket_type_ids?.includes(ticket.key!)) && { draft_key: ticket.key }),
		})),
		...(addonConfiguration && { addon_configuration: addonConfiguration }),
	};
}

export function thumbnailFailureMessage(error: unknown, fallback: string) {
	const response = error as { data?: { message?: string } };
	return response.data?.message || (error instanceof Error ? error.message : fallback);
}

export function isProductPreorderConfigured(product: Pick<Product, 'composition' | 'manage_inventory' | 'allow_preorder' | 'variants'>): boolean {
	if (product.composition === 'fixed_combo') return false;
	const activeVariants = (product.variants ?? []).filter((variant) => variant.is_active !== false);
	if (activeVariants.length > 0) {
		return activeVariants.some((variant) => Boolean(variant.manage_inventory) && Boolean(variant.allow_preorder));
	}
	return Boolean(product.manage_inventory) && Boolean(product.allow_preorder);
}

export function isEligibleEventAddonProduct(product: Product, excludedCodes: ReadonlySet<string>): boolean {
	if (!product.code || excludedCodes.has(product.code.toUpperCase())) return false;
	if (product.is_active === false || product.status !== ProductStatus.PUBLISHED) return false;
	if (product.type !== ProductType.ITEM) return false;
	return !isProductPreorderConfigured(product);
}

export function isEventAddonProductPurchasable(
	product: Pick<Product, 'composition' | 'manage_inventory' | 'inventory_quantity' | 'variants' | 'combo_available_quantity'>,
): boolean {
	if (product.composition === 'fixed_combo') {
		const available = product.combo_available_quantity;
		if (available !== undefined && available !== null && available <= 0) return false;
		return true;
	}
	const activeVariants = (product.variants ?? []).filter((variant) => variant.is_active !== false);
	if (activeVariants.length > 0) {
		return activeVariants.some((variant) => !variant.manage_inventory || Number(variant.inventory_quantity ?? 0) > 0);
	}
	if (product.manage_inventory) {
		return Number(product.inventory_quantity ?? 0) > 0;
	}
	return true;
}

export function pageEligibleEventAddons(
	products: ReadonlyArray<Product>,
	excludedCodes: ReadonlySet<string>,
	page: number,
	pageSize: number,
): { items: Product[]; total: number } {
	const eligible = products.filter((product) => isEligibleEventAddonProduct(product, excludedCodes));
	const safePage = Math.max(1, Math.floor(page) || 1);
	const safeSize = Math.max(1, Math.floor(pageSize) || 1);
	const start = (safePage - 1) * safeSize;
	return {
		items: eligible.slice(start, start + safeSize),
		total: eligible.length,
	};
}

export function moveEventAddon<T>(items: T[], index: number, direction: -1 | 1): T[] {
	const target = index + direction;
	if (index < 0 || index >= items.length || target < 0 || target >= items.length) return [...items];
	const next = [...items];
	const [moved] = next.splice(index, 1);
	next.splice(target, 0, moved!);
	return next;
}

export function eventAddonsSavePayload(
	requirement: EventAddonRequirement = EventAddonRequirement.OPTIONAL,
	quantityMode: EventAddonQuantityMode = EventAddonQuantityMode.ANY_QTY,
	addons: ReadonlyArray<{ product_code: string; ticket_type_ids?: string[] }> = [],
): EventAddonConfiguration {
	return {
		addon_requirement: requirement,
		addon_quantity_mode: requirement === EventAddonRequirement.OPTIONAL ? EventAddonQuantityMode.ANY_QTY : quantityMode,
		addons: addons.map((row) => ({
			product_code: row.product_code,
			...(requirement === EventAddonRequirement.COMPULSORY && row.ticket_type_ids?.length && { ticket_type_ids: row.ticket_type_ids }),
		})),
	};
}
