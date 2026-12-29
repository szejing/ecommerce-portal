import { Package } from 'yeppi-common';

export type VoucherCommerceItem = 'product' | 'service';
export type VoucherEventSelection = { id: string; ticket_type_ids?: string[] };
export type VoucherScope = {
	commerce?: VoucherCommerceItem[];
	event?: { items: 'tickets' | 'both' | 'merchandise'; events?: VoucherEventSelection[] };
};
export type VoucherMetadata = Record<string, unknown> & { scope?: VoucherScope };
export type VoucherScopeOptions = {
	package: Package;
	events: { id: string; name: string; ticket_types: { id: string; name: string }[] }[];
};

type ScopeError = 'optionsUnavailable' | 'chooseItems' | 'packageMismatch' | 'chooseEvents' | 'chooseTickets' | 'unavailableSelection';

export function defaultVoucherScope(plan: Package): VoucherScope {
	return plan === Package.EVENTS ? { event: { items: 'tickets' } } : { commerce: ['product', 'service'] };
}

/** Only write scope for creation or an explicit edit. Empty lists are incomplete drafts, not “all”. */
export function voucherScopeFields(
	scope: VoucherScope | undefined,
	original: VoucherMetadata | null | undefined,
	options: VoucherScopeOptions | undefined,
	create = false,
): { fields: { metadata?: VoucherMetadata }; error?: never } | { error: ScopeError; fields?: never } {
	if (!create && JSON.stringify(scope) === JSON.stringify(original?.scope)) return { fields: {} };
	if (!options) return { error: 'optionsUnavailable' };
	if (!scope || (!scope.event && !scope.commerce?.length) || scope.commerce?.length === 0) return { error: 'chooseItems' };

	const plan = options.package;
	if (plan !== Package.FULL && !(plan === Package.ECOMMERCE && !scope.event)
		&& !(plan === Package.EVENTS && !scope.commerce && scope.event?.items === 'tickets')) {
		return { error: 'packageMismatch' };
	}
	if (scope.event?.events?.length === 0) return { error: 'chooseEvents' };
	for (const selection of scope.event?.events ?? []) {
		if (selection.ticket_type_ids?.length === 0) return { error: 'chooseTickets' };
		const event = options.events.find(({ id }) => id === selection.id);
		if (!event || selection.ticket_type_ids?.some(id => !event.ticket_types.some(ticket => ticket.id === id))) {
			return { error: 'unavailableSelection' };
		}
	}
	return { fields: { metadata: { ...original, scope } } };
}
