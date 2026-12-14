import { describe, expect, it } from 'vitest';
import {
	EventAddonQuantityMode,
	EventAddonRequirement,
	ParticipantInformationPolicy,
	ProductStatus,
	ProductType,
} from 'yeppi-common';
import { Routes } from '../../server/routes.server';
import {
	blankEventTicketType,
	eventTicketTypeBody,
	eventTicketTypeErrors,
	eventAddonsSavePayload,
	eventCreatePayload,
	eventDetailsPayload,
	eventScheduleValue,
	initialEventDetailsForm,
	readEventScheduleInput,
	writeEventScheduleInput,
	isEligibleEventAddonProduct,
	isEventAddonProductPurchasable,
	moveEventAddon,
	pageEligibleEventAddons,
	parseOptionalCoord,
	type EventTicketType,
} from '~/utils/event-form';
import type { Product } from '~/utils/types/product';

const saved = {
	name: 'Night market',
	venue: 'Hall',
	description: '',
	latitude: 3.139,
	longitude: 101.6869,
	timezone: 'Asia/Kuala_Lumpur',
	starts_at: '2026-11-28T02:30:45.000Z',
	ends_at: '2026-11-28T04:00:00.000Z',
	sales_start: '2026-11-01T00:00:00.000Z',
	sales_end: '2026-11-28T02:00:00.000Z',
	early_bird_start: null,
	early_bird_end: null,
	participant_policy: null,
};

describe('event details form', () => {
	it('defaults checkout requirements off and saves independent changes', () => {
		const defaults = { require_license_photo: false, require_ic_no: false, require_vehicle: false };
		expect(eventCreatePayload(initialEventDetailsForm(saved), [], [])).toMatchObject(defaults);
		const selected = { ...defaults, require_license_photo: true, require_vehicle: true };
		const form = initialEventDetailsForm({ ...saved, ...selected });
		expect(form).toMatchObject(selected);
		form.require_vehicle = false;
		form.require_ic_no = true;
		expect(eventDetailsPayload(form, [], saved)).toMatchObject({ ...selected, require_vehicle: false, require_ic_no: true });
	});

	it('defaults to a hidden joining count and preloads or clears the optional livestream URL', () => {
		const url = 'https://www.facebook.com/example/live';
		const defaultForm = initialEventDetailsForm(saved);
		expect(eventCreatePayload(defaultForm, [], [])).toMatchObject({ livestream_url: null, show_joining_count: false });

		const form = initialEventDetailsForm({ ...saved, livestream_url: url, show_joining_count: true });
		expect(form).toMatchObject({ livestream_url: url, show_joining_count: true });
		form.livestream_url = ` ${url} `;
		expect(eventDetailsPayload(form, [], saved)).toMatchObject({ livestream_url: url, show_joining_count: true });
		form.livestream_url = '';
		form.show_joining_count = false;
		expect(eventDetailsPayload(form, [], saved)).toMatchObject({ livestream_url: null, show_joining_count: false });
	});

	it('keeps an unchanged schedule instant and treats a missing participant policy as inherit', () => {
		const form = initialEventDetailsForm(saved);
		expect(form.starts_at).toBe('2026-11-28T10:30');
		expect(form.participant_policy).toBe('inherit');
		expect(form.latitude).toBe(3.139);
		expect(form.longitude).toBe(101.6869);
		expect(eventScheduleValue(form, 'starts_at', saved)).toBe(saved.starts_at);

		form.starts_at = '2026-11-28T11:30';
		expect(eventScheduleValue(form, 'starts_at', saved)).toBe('2026-11-28T03:30:00.000Z');
		expect(eventScheduleValue(form, 'early_bird_start')).toBeNull();
	});

	it('includes the full last day for event, sales and early bird ranges', () => {
		const form = initialEventDetailsForm(saved);
		form.starts_at = '2026-11-28T00:00';
		expect(eventScheduleValue(form, 'starts_at')).toBe('2026-11-27T16:00:00.000Z');
		for (const field of ['ends_at', 'sales_end', 'early_bird_end'] as const) {
			form[field] = '2026-11-28T23:59';
			expect(eventScheduleValue(form, field)).toBe('2026-11-28T15:59:59.999Z');
		}
	});

	it('reads and writes schedule inputs without shifting the clock', () => {
		expect(readEventScheduleInput('')).toBeNull();
		expect(readEventScheduleInput('2026-11-28T10:30')).toEqual({
			year: 2026,
			month: 11,
			day: 28,
			time: '10:30',
		});
		expect(writeEventScheduleInput({ year: 2026, month: 11, day: 28 }, '9:5')).toBe('2026-11-28T09:05');
		expect(writeEventScheduleInput({ year: 2026, month: 1, day: 2 }, '')).toBe('2026-01-02T00:00');
	});

	it('sends the same details payload for create and update, with inherit stored as null', () => {
		const form = initialEventDetailsForm(saved);
		const created = eventDetailsPayload(form, ['https://cdn.example/a.webp']);
		expect(created.participant_policy).toBeNull();
		expect(created.thumbnail_urls).toEqual(['https://cdn.example/a.webp']);
		expect(created.starts_at).toBe('2026-11-28T02:30:00.000Z');
		expect(created.latitude).toBe(3.139);
		expect(created.longitude).toBe(101.6869);

		form.participant_policy = ParticipantInformationPolicy.ALL_PARTICIPANTS;
		form.latitude = null;
		form.longitude = null;
		const updated = eventDetailsPayload(form, ['https://cdn.example/a.webp'], saved);
		expect(updated.participant_policy).toBe(ParticipantInformationPolicy.ALL_PARTICIPANTS);
		expect(updated.starts_at).toBe(saved.starts_at);
		expect(updated.latitude).toBeNull();
		expect(updated.longitude).toBeNull();
	});

	it('includes normalized ticket data in the create payload without draft keys', () => {
		const form = initialEventDetailsForm(saved);
		const ticket = { ...blankEventTicketType(), key: 'local-key', name: ' VIP ', currency_code: 'myr', price: 50 };

		const payload = eventCreatePayload(form, ['https://cdn.example/a.webp'], [ticket]);

		expect(payload).toMatchObject({
			name: 'Night market',
			starts_at: '2026-11-28T02:30:00.000Z',
			thumbnail_urls: ['https://cdn.example/a.webp'],
		});
		expect(payload.ticket_types).toEqual([{
			name: 'VIP', description: '', currency_code: 'MYR', price: 50, early_bird_price: null, is_active: true,
		}]);
	});

	it('links selected merchandise to draft tickets and clears restrictions when optional', () => {
		const ticket = { ...blankEventTicketType(), key: 'vip', name: 'VIP' };
		const rows = [{ product_code: 'TEE', ticket_type_ids: ['vip'] }];
		const mode = EventAddonQuantityMode.FOLLOW_TICKET_QTY;
		const required = eventAddonsSavePayload(EventAddonRequirement.COMPULSORY, mode, rows);
		const payload = eventCreatePayload(initialEventDetailsForm(saved), [], [ticket], required);
		expect(payload.ticket_types[0]).toMatchObject({ draft_key: 'vip' });
		expect(payload.addon_configuration?.addons).toEqual(rows);
		expect(eventAddonsSavePayload(EventAddonRequirement.OPTIONAL, mode, rows)).toMatchObject({
			addon_quantity_mode: EventAddonQuantityMode.ANY_QTY,
			addons: [{ product_code: 'TEE' }],
		});
	});

	it('submits the ordered product and combo codes with the event add-on rules', () => {
		const configuration = eventAddonsSavePayload(
			EventAddonRequirement.COMPULSORY,
			EventAddonQuantityMode.FOLLOW_TICKET_QTY,
			[{ product_code: 'TEE-01' }, { product_code: 'PACK-01' }],
		);
		const form = initialEventDetailsForm(saved);

		expect(eventCreatePayload(form, [], [], configuration)).toMatchObject({
			addon_configuration: {
				addon_requirement: 'compulsory',
				addon_quantity_mode: 'follow_ticket_qty',
				addons: [{ product_code: 'TEE-01' }, { product_code: 'PACK-01' }],
			},
		});
		expect(eventCreatePayload(form, [], [])).not.toHaveProperty('addon_configuration');
	});

	it('preserves unlimited and sold-out capacity and validates whole-number limits', () => {
		const ticket = { ...blankEventTicketType(), name: 'VIP', capacity: 0, entry_limit: 2 };
		expect(eventTicketTypeBody(ticket)).toMatchObject({ capacity: 0, entry_limit: 2 });
		expect(eventTicketTypeBody({ ...ticket, capacity: null, entry_limit: 0 })).toMatchObject({ capacity: null, entry_limit: 0 });
		expect(eventTicketTypeErrors({ ...ticket, capacity: -1, entry_limit: 1.5 })).toEqual({ capacity: 'limit', entry_limit: 'limit' });
	});

	it('accepts a priced ticket type and rejects a blank name or an early-bird price above the regular price', () => {
		expect(blankEventTicketType()).toEqual({
			name: '',
			description: '',
			currency_code: 'MYR',
			price: 0,
			early_bird_price: null,
			is_active: true,
		});
		expect(eventTicketTypeErrors(blankEventTicketType())).toEqual({ name: 'name' });
		expect(eventTicketTypeErrors({
			name: 'VIP',
			description: '',
			currency_code: 'myr',
			price: 80,
			early_bird_price: 90,
			is_active: true,
		})).toEqual({ early_bird_price: 'earlyBird' });
		expect(eventTicketTypeErrors({
			name: 'VIP',
			description: 'x'.repeat(6001),
			currency_code: 'MYR',
			price: 80,
			early_bird_price: null,
			is_active: true,
		})).toEqual({ description: 'description' });

		expect(eventTicketTypeBody({
			name: '  General  ',
			description: '  <p>Includes <strong>seat</strong></p>  ',
			currency_code: 'myr',
			price: 40,
			early_bird_price: null,
			is_active: true,
		})).toEqual({
			name: 'General',
			description: '<p>Includes <strong>seat</strong></p>',
			currency_code: 'MYR',
			price: 40,
			early_bird_price: null,
			is_active: true,
		});
		expect(eventTicketTypeBody({
			name: 'General',
			description: '<p><br></p>',
			currency_code: 'MYR',
			price: 40,
			early_bird_price: null,
			is_active: true,
		}).description).toBe('');
	});

	it('parses optional coordinates and omits ticket type code from the EventTicketType shape', () => {
		expect(parseOptionalCoord('')).toBeNull();
		expect(parseOptionalCoord(null)).toBeNull();
		expect(parseOptionalCoord('3.15')).toBe(3.15);
		expect(parseOptionalCoord('not-a-number')).toBeNull();

		const ticketType = {
			id: '11111111-1111-4111-8111-111111111111',
			name: 'VIP',
			description: 'Front row',
			currency_code: 'MYR',
			price: 50,
			early_bird_price: null,
			is_active: true,
		} satisfies EventTicketType;
		expect(ticketType).not.toHaveProperty('code');
	});

	it('filters eligible event add-ons (single + fixed_combo) and rejects pre-order, service, draft, or already-attached products', () => {
		const baseProduct = (overrides: Partial<Product>): Product => ({
			code: 'TEE-01',
			name: 'Event Tee',
			is_active: true,
			status: ProductStatus.PUBLISHED,
			type: ProductType.ITEM,
			composition: 'single',
			updated_at: new Date(),
			...overrides,
		});
		const excluded = new Set(['ALREADY']);

		expect(isEligibleEventAddonProduct(baseProduct({}), excluded)).toBe(true);
		expect(isEligibleEventAddonProduct(baseProduct({ code: 'COMBO-01', composition: 'fixed_combo' }), excluded)).toBe(true);
		expect(isEligibleEventAddonProduct(baseProduct({ code: 'ALREADY' }), excluded)).toBe(false);
		expect(isEligibleEventAddonProduct(baseProduct({ type: ProductType.SERVICE }), excluded)).toBe(false);
		expect(isEligibleEventAddonProduct(baseProduct({ status: ProductStatus.DRAFT }), excluded)).toBe(false);
		expect(isEligibleEventAddonProduct(baseProduct({ manage_inventory: true, allow_preorder: true }), excluded)).toBe(false);
		expect(
			isEligibleEventAddonProduct(
				baseProduct({
					variants: [{ variant_code: 'V1', manage_inventory: true, allow_preorder: true }],
				}),
				excluded,
			),
		).toBe(false);
		expect(
			isEligibleEventAddonProduct(
				baseProduct({
					variants: [{ variant_code: 'V-OFF', is_active: false, manage_inventory: true, allow_preorder: true }],
				}),
				excluded,
			),
		).toBe(true);

		expect(isEventAddonProductPurchasable(baseProduct({ manage_inventory: true, inventory_quantity: 0 }))).toBe(false);
		expect(isEventAddonProductPurchasable(baseProduct({ manage_inventory: true, inventory_quantity: 3 }))).toBe(true);
		expect(
			isEventAddonProductPurchasable(
				baseProduct({
					composition: 'fixed_combo',
					combo_available_quantity: 0,
				}),
			),
		).toBe(false);

		const catalog = [
			baseProduct({ code: 'PRE', manage_inventory: true, allow_preorder: true }),
			baseProduct({ code: 'A' }),
			baseProduct({ code: 'B' }),
			baseProduct({ code: 'C' }),
			baseProduct({ code: 'ALREADY' }),
		];
		expect(pageEligibleEventAddons(catalog, excluded, 1, 2)).toEqual({
			items: [expect.objectContaining({ code: 'A' }), expect.objectContaining({ code: 'B' })],
			total: 3,
		});
		expect(pageEligibleEventAddons(catalog, excluded, 2, 2).items.map(row => row.code)).toEqual(['C']);
	});

	it('reorders event add-ons and builds the PUT /events/:id/addons payload', () => {
		expect(Routes.Events.Addons('evt-1')).toBe('events/evt-1/addons');
		const reordered = moveEventAddon([{ product_code: 'A' }, { product_code: 'B' }, { product_code: 'C' }], 0, 1);
		expect(reordered.map(row => row.product_code)).toEqual(['B', 'A', 'C']);

		expect(
			eventAddonsSavePayload(EventAddonRequirement.COMPULSORY, EventAddonQuantityMode.FOLLOW_TICKET_QTY, reordered),
		).toEqual({
			addon_requirement: EventAddonRequirement.COMPULSORY,
			addon_quantity_mode: EventAddonQuantityMode.FOLLOW_TICKET_QTY,
			addons: [{ product_code: 'B' }, { product_code: 'A' }, { product_code: 'C' }],
		});
	});
});
