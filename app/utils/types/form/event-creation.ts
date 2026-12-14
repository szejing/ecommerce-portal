import type { EventAddonQuantityMode, EventAddonRequirement, ParticipantInformationPolicy } from 'yeppi-common';

export type EventScheduleField = 'starts_at' | 'ends_at' | 'sales_start' | 'sales_end' | 'early_bird_start' | 'early_bird_end';

export type EventDetailsForm = {
	name: string;
	venue: string;
	description: string;
	livestream_url: string;
	show_joining_count: boolean;
	require_license_photo: boolean;
	require_ic_no: boolean;
	require_vehicle: boolean;
	latitude: number | null;
	longitude: number | null;

	timezone: string;
	starts_at: string;
	ends_at: string;
	sales_start: string;
	sales_end: string;
	early_bird_start: string;
	early_bird_end: string;

	participant_policy: ParticipantInformationPolicy | 'inherit';
};

export type EventTicketTypeInput = {
	name: string;
	description: string;
	currency_code: string;
	price: number;
	early_bird_price: number | null;
	capacity?: number | null;
	entry_limit?: number;
	is_active: boolean;
};

export type EventUpdate = Omit<EventDetailsForm, EventScheduleField | 'participant_policy' | 'livestream_url'> & Record<EventScheduleField, string | null> & {
	participant_policy: ParticipantInformationPolicy | null;
	livestream_url: string | null;
	thumbnail_urls: string[];
};

export type EventCreate = EventUpdate & {
	ticket_types: Array<EventTicketTypeInput & { draft_key?: string }>;
	addon_configuration?: EventAddonConfiguration;
};

export type EventAddonConfiguration = {
	addon_requirement: EventAddonRequirement;
	addon_quantity_mode: EventAddonQuantityMode;
	addons: Array<{ product_code: string; ticket_type_ids?: string[] }>;
};
