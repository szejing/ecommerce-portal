import { describe, expect, it } from 'vitest';
import { Package } from 'yeppi-common';
import { defaultVoucherScope, voucherScopeFields, type VoucherScopeOptions } from '../../app/utils/voucher/scope';

const events = [{ id: 'race', name: 'Race', ticket_types: [{ id: 'adult', name: 'Adult' }] }];
const full: VoucherScopeOptions = { package: Package.FULL, events };
const eventOnly: VoucherScopeOptions = { package: Package.EVENTS, events };
const ecommerce: VoucherScopeOptions = { package: Package.ECOMMERCE, events: [] };

describe('voucher eligibility payload', () => {
	it('defaults new Events vouchers to all event tickets with no ID lists', () => {
		expect(voucherScopeFields(defaultVoucherScope(Package.EVENTS), undefined, eventOnly, true)).toEqual({
			fields: { metadata: { scope: { event: { items: 'tickets' } } } },
		});
	});

	it('defaults new Ecommerce vouchers to products and services', () => {
		expect(voucherScopeFields(defaultVoucherScope(Package.ECOMMERCE), undefined, ecommerce, true)).toEqual({
			fields: { metadata: { scope: { commerce: ['product', 'service'] } } },
		});
	});

	it('can combine commerce and selected event merchandise and tickets on Full', () => {
		const scope = { commerce: ['service'], event: { items: 'both', events: [{ id: 'race' }] } } as const;
		const draft = { commerce: [...scope.commerce], event: { items: scope.event.items, events: [...scope.event.events] } };
		expect(voucherScopeFields(draft, { tag: 'keep' }, full)).toEqual({ fields: { metadata: { tag: 'keep', scope } } });
		expect(voucherScopeFields(draft, undefined, eventOnly, true)).toEqual({ error: 'packageMismatch' });
		expect(voucherScopeFields(draft, undefined, ecommerce, true)).toEqual({ error: 'packageMismatch' });
	});

	it('leaves legacy and existing scoped vouchers alone on unrelated edits, even if options fail', () => {
		expect(voucherScopeFields(undefined, { tag: 'keep' }, undefined)).toEqual({ fields: {} });
		const scope = { event: { items: 'tickets' as const, events: [{ id: 'retired' }] } };
		expect(voucherScopeFields(scope, { tag: 'keep', scope }, undefined)).toEqual({ fields: {} });
	});

	it('rejects empty selections instead of broadening to all events or tickets', () => {
		expect(voucherScopeFields({}, undefined, full, true)).toEqual({ error: 'chooseItems' });
		expect(voucherScopeFields({ event: { items: 'tickets', events: [] } }, undefined, full, true)).toEqual({ error: 'chooseEvents' });
		expect(voucherScopeFields({ event: { items: 'tickets', events: [{ id: 'race', ticket_type_ids: [] }] } }, undefined, full, true)).toEqual({ error: 'chooseTickets' });
	});

	it('rejects unavailable event or ticket selections and blocks creation when options fail', () => {
		expect(voucherScopeFields({ event: { items: 'tickets', events: [{ id: 'race', ticket_type_ids: ['other'] }] } }, undefined, full, true)).toEqual({ error: 'unavailableSelection' });
		expect(voucherScopeFields(undefined, undefined, undefined, true)).toEqual({ error: 'optionsUnavailable' });
	});
});
