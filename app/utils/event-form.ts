import { parseAbsolute, parseDateTime, toCalendarDateTime } from '@internationalized/date';
import type { EventStatus, ParticipantInformationPolicy } from 'yeppi-common';

export type EventTicketType = {
	id: string;
	code: string;
	name: string;
	currency_code: string;
	price: number;
	early_bird_price: number | null;
	is_active: boolean;
};

export type EventScheduleField = 'starts_at' | 'ends_at' | 'sales_start' | 'sales_end' | 'early_bird_start' | 'early_bird_end';

export type MerchantEvent = {
	id: string;
	name: string;
	description: string;
	venue: string;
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
	thumbnail_url: string | null;
	thumbnail_urls?: string[] | null;
	ticket_types: EventTicketType[];
};

export type EventDetailsForm = {
	name: string;
	venue: string;
	description: string;
	timezone: string;
	starts_at: string;
	ends_at: string;
	sales_start: string;
	sales_end: string;
	early_bird_start: string;
	early_bird_end: string;
	participant_policy: ParticipantInformationPolicy | 'inherit';
};

export type EventPolicyOption = { label: string; value: EventDetailsForm['participant_policy'] };

export type EventDetailsSource = Partial<Pick<MerchantEvent, 'name' | 'description' | 'venue' | 'timezone' | 'participant_policy' | EventScheduleField | 'thumbnail_url' | 'thumbnail_urls'>>;

export function eventInputDate(value: string | null | undefined, timezone: string) {
	return value ? toCalendarDateTime(parseAbsolute(value, timezone)).toString().slice(0, 16) : '';
}

export function initialEventDetailsForm(event?: EventDetailsSource | null): EventDetailsForm {
	const timezone = event?.timezone ?? 'Asia/Kuala_Lumpur';
	return {
		name: event?.name ?? '',
		venue: event?.venue ?? '',
		description: event?.description ?? '',
		timezone,
		starts_at: eventInputDate(event?.starts_at, timezone),
		ends_at: eventInputDate(event?.ends_at, timezone),
		sales_start: eventInputDate(event?.sales_start, timezone),
		sales_end: eventInputDate(event?.sales_end, timezone),
		early_bird_start: eventInputDate(event?.early_bird_start, timezone),
		early_bird_end: eventInputDate(event?.early_bird_end, timezone),
		participant_policy: event?.participant_policy ?? 'inherit',
	};
}

export function eventScheduleValue(form: EventDetailsForm, field: EventScheduleField, current?: EventDetailsSource | null) {
	const value = form[field];
	if (current && form.timezone === current.timezone && value === eventInputDate(current[field], current.timezone ?? form.timezone)) {
		return current[field] ?? null;
	}
	return value ? parseDateTime(value).toDate(form.timezone, 'reject').toISOString() : null;
}

export function eventDetailsPayload(form: EventDetailsForm, thumbnailUrls: string[], current?: EventDetailsSource | null) {
	return {
		...form,
		thumbnail_urls: thumbnailUrls,
		starts_at: eventScheduleValue(form, 'starts_at', current),
		ends_at: eventScheduleValue(form, 'ends_at', current),
		sales_start: eventScheduleValue(form, 'sales_start', current),
		sales_end: eventScheduleValue(form, 'sales_end', current),
		early_bird_start: eventScheduleValue(form, 'early_bird_start', current),
		early_bird_end: eventScheduleValue(form, 'early_bird_end', current),
		participant_policy: form.participant_policy === 'inherit' ? null : form.participant_policy,
	};
}

export function thumbnailFailureMessage(error: unknown, fallback: string) {
	const response = error as { data?: { message?: string } };
	return response.data?.message || (error instanceof Error ? error.message : fallback);
}
