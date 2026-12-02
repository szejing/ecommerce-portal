import { describe, expect, it, vi } from 'vitest';
import { OrderItemStatus, OrderType } from 'yeppi-common';
import { getOrderColumns } from '../../app/utils/table-columns/order/order';

vi.mock('#components', () => ({
	UBadge: { name: 'UBadge' },
	UButton: { name: 'UButton' },
	UIcon: { name: 'UIcon' },
	UTooltip: { name: 'UTooltip' },
}));

type NamedVnode = {
	type?: { name?: string } | string;
	props?: Record<string, unknown>;
	children?: unknown;
};

function columnById(id: string) {
	const columns = getOrderColumns((key) => key);
	const column = columns.find((entry) => ('id' in entry && entry.id === id) || ('accessorKey' in entry && entry.accessorKey === id));
	expect(column).toBeTruthy();
	return column!;
}

function renderOrderNoCell(order: {
	items: Array<{ is_preorder?: boolean; status: OrderItemStatus }>;
	order_type?: OrderType;
	fulfillments?: Array<{ shipping_method?: { description: string } }>;
}) {
	const cell = columnById('order_no').cell;
	expect(typeof cell).toBe('function');
	return (
		cell as (ctx: {
			row: {
				original: {
					order_no: string;
					order_date_time: string;
					items: typeof order.items;
					order_type?: OrderType;
					fulfillments?: typeof order.fulfillments;
				};
			};
		}) => NamedVnode
	)({
		row: {
			original: {
				order_no: 'ORD-1',
				order_date_time: '12 Sep 2026 19:00:00',
				items: order.items,
				order_type: order.order_type,
				fulfillments: order.fulfillments,
			},
		},
	});
}

function vnodeChildren(node: NamedVnode): unknown[] {
	const children = node.children;
	if (typeof children === 'function') return [(children as () => unknown)()];
	if (Array.isArray(children)) return children;
	if (children && typeof children === 'object') {
		return Object.values(children as Record<string, unknown>).flatMap((slot) => (typeof slot === 'function' ? [(slot as () => unknown)()] : [slot]));
	}
	return [];
}

function findNamedVnode(vnode: unknown, name: string): NamedVnode | undefined {
	if (!vnode || typeof vnode !== 'object') return undefined;
	const node = vnode as NamedVnode;
	if (typeof node.type === 'object' && node.type?.name === name) return node;
	for (const child of vnodeChildren(node)) {
		const found = findNamedVnode(child, name);
		if (found) return found;
	}
	return undefined;
}

describe('getOrderColumns sorting', () => {
	it('disables sorting on the index column', () => {
		expect(columnById('index').enableSorting).toBe(false);
	});

	it('enables sorting on data columns', () => {
		for (const id of [
			'order_no',
			'customer',
			'status',
			'gross_amt',
			'tax_amt_exc',
			'net_amt',
			'shipping_fee',
			'payable_total',
		]) {
			expect(columnById(id).enableSorting).not.toBe(false);
		}
	});
});

describe('getOrderColumns order_no Pre-order badge', () => {
	it('shows a warning Pre-order badge when an active item is a Pre-order Line', () => {
		const badge = findNamedVnode(renderOrderNoCell({ items: [{ is_preorder: true, status: OrderItemStatus.ACTIVE }] }), 'UBadge');
		expect(badge?.props?.color).toBe('warning');
	});

	it('hides the Pre-order badge when only voided lines are pre-order', () => {
		expect(findNamedVnode(renderOrderNoCell({ items: [{ is_preorder: true, status: OrderItemStatus.VOIDED }] }), 'UBadge')).toBeUndefined();
	});

	it('hides the Pre-order badge when no line is pre-order', () => {
		expect(findNamedVnode(renderOrderNoCell({ items: [{ is_preorder: false, status: OrderItemStatus.ACTIVE }] }), 'UBadge')).toBeUndefined();
	});

	it('shows the order type icon beside the order number', () => {
		const cell = renderOrderNoCell({
			items: [],
			order_type: OrderType.DELIVERY,
			fulfillments: [{ shipping_method: { description: 'Standard delivery' } }],
		});
		const orderNoLine = vnodeChildren(cell)[0] as NamedVnode;
		const [typeNode, orderNoNode] = vnodeChildren(orderNoLine) as NamedVnode[];
		const icon = findNamedVnode(typeNode, 'UIcon');

		expect(typeof typeNode.type === 'object' && typeNode.type?.name).toBe('UTooltip');
		expect(typeNode.props?.text).toBe('Standard delivery');
		expect(icon?.props?.name).toBe('i-heroicons-truck');
		expect(orderNoNode.props?.class).toContain('font-medium');
		expect(orderNoNode.children).toBe('ORD-1');
	});

	it('does not keep a separate order type column', () => {
		const columns = getOrderColumns((key) => key);
		expect(columns.some((entry) => 'id' in entry && entry.id === 'order_type')).toBe(false);
	});
});
