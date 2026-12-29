import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';

const root = '/merchant/affiliates';
const recipient = { masked_email: 'r***@example.test', verified: true, can_verify: true };
const filters = { from: '2026-11-28', to: '2026-12-27' };
const generated_at = '2026-12-27T00:00:00Z';
const row = { order_no: 'O1', affiliate_id: 'a1', affiliate_slug: 'Robin', date_basis: 'recorded', category: 'unclassified', currency_code: 'MYR', recorded_at: generated_at, eligible_net_sales: null, commission: null, status: 'needs_review', review_reason: 'refund_review' };
const summary = [
	{ currency_code: 'MYR', eligible_net_sales: 56, commission: 8, transaction_count: 3, unknown_sales_count: 1 },
	{ currency_code: 'USD', eligible_net_sales: 20, commission: 1, transaction_count: 1, unknown_sales_count: 0 },
];
const report = { rows: [row], summary, transaction_count: 4, total: 76, page: 1, page_size: 25, generated_at, ...filters };
const preview = { id: 's1', status: 'draft', ...recipient, ...filters, generated_at, summary, rows: [row, { ...row, order_no: 'O2' }], transaction_count: 2 };

afterEach(() => vi.unstubAllGlobals());

it('keeps server-wide currency totals, uses backend default dates, and hides a stale report after filters change', async () => {
	const { default: CommissionReport } = await import('~/components/Affiliate/CommissionReport.vue');
	let resolveFirst!: (value: typeof report) => void;
	const oldResponse = new Promise<typeof report>((resolve) => {
		resolveFirst = resolve;
	});
	let resolvePreview!: (value: typeof preview) => void;
	const oldPreview = new Promise<typeof preview>((resolve) => {
		resolvePreview = resolve;
	});
	const request = vi.fn(async (url: string, options: { query?: Record<string, unknown> }) => {
		if (url.endsWith('/commission-report')) {
			if (options.query?.page === 2) return { ...report, page: 2, rows: [{ ...row, order_no: 'PAGE-2' }] };
			return options.query?.from ? report : oldResponse;
		}
		if (url === `${root}/commission-report/options`) return { items: [{ id: 'a1', label: 'Robin' }], has_more: false };
		if (url === `${root}/a1/statement-recipient`) return recipient;
		if (url === `${root}/a1/statements`) return { statements: [] };
		if (url === `${root}/a1/statements/preview`) return oldPreview;
	});
	vi.stubGlobal('$fetch', request);
	const wrapper = await mountSuspended(CommissionReport, { props: { initialAffiliate: 'a1', canEdit: true, isAdmin: true } });
	try {
		expect(request).toHaveBeenCalledWith(`${root}/commission-report`, expect.objectContaining({ query: { affiliate_id: 'a1', page: 1, page_size: 25 } }));
		await wrapper.get('input[data-testid="commission-from"]').setValue(filters.from);
		await wrapper.get('input[data-testid="commission-to"]').setValue(filters.to);
		await wrapper.get('[data-testid="commission-filters"]').trigger('submit');
		await flushPromises();
		resolveFirst({ ...report, rows: [{ ...row, order_no: 'STALE' }] });
		await flushPromises();
		expect(wrapper.text()).not.toContain('STALE');
		expect(wrapper.text()).toContain('USD');
		expect(wrapper.text()).toContain('O1');
		expect(wrapper.text()).toContain('Unavailable');
		const secondPage = wrapper.findAll('nav button').find(button => button.text().trim() === '2');
		expect(secondPage).toBeDefined();
		await secondPage!.trigger('click');
		await flushPromises();
		expect(request).toHaveBeenCalledWith(`${root}/commission-report`, expect.objectContaining({ query: { affiliate_id: 'a1', page: 2, page_size: 25, ...filters } }));
		expect(wrapper.text()).toContain('PAGE-2');
		expect(wrapper.text()).toContain('USD');
		await wrapper.get('[data-testid="statement-preview"]').trigger('click');
		await wrapper.get('input[data-testid="commission-from"]').setValue('2026-12-01');
		resolvePreview({ ...preview, rows: [{ ...row, order_no: 'STALE-PREVIEW' }] });
		await flushPromises();
		expect(wrapper.text()).not.toContain('PAGE-2');
		expect(wrapper.text()).not.toContain('STALE-PREVIEW');
		expect(wrapper.find('[data-testid="statement-preview"]').exists()).toBe(false);
	} finally { wrapper.unmount(); }
});

it.each([
	['a transport failure', new Error('Connection interrupted')],
	['an unclassified conflict', Object.assign(new Error('HTTP 409'), { data: { data: { error: { statusCode: 409, message: 'Statement already claimed' } } } })],
])('keeps delivery unknown after %s and does not resend', async (_scenario, failure) => {
	const { default: StatementPanel } = await import('~/components/Affiliate/StatementPanel.vue');
	let attempted = false;
	const request = vi.fn(async (url: string) => {
		if (url.endsWith('/statement-recipient')) return recipient;
		if (url.endsWith('/statements')) return { statements: [{ ...preview, status: attempted ? 'delivery_unknown' : 'draft' }] };
		if (url.endsWith('/preview')) return { ...preview, rows: preview.rows.map(item => ({ ...item, customer_email: 'never-show@example.test' })) };
		if (url.endsWith('/send')) {
			attempted = true;
			throw failure;
		}
	});
	vi.stubGlobal('$fetch', request);
	const wrapper = await mountSuspended(StatementPanel, { attachTo: document.body, props: { affiliateId: 'a1', filters, canEdit: true, isAdmin: true } });
	try {
		await flushPromises();
		await wrapper.get('[data-testid="statement-preview"]').trigger('click');
		await flushPromises();
		expect(request).toHaveBeenCalledWith(`${root}/a1/statements/preview`, expect.objectContaining({ method: 'POST', body: filters }));
		expect(wrapper.text()).toContain('O2');
		expect(wrapper.text()).toContain(recipient.masked_email);
		expect(wrapper.text()).not.toContain('never-show');
		await wrapper.get('[data-testid="statement-review-send"]').trigger('click');
		expect(request.mock.calls.filter(([url]) => url.endsWith('/send'))).toHaveLength(0);
		const confirm = document.querySelector<HTMLButtonElement>('[data-testid="statement-confirm-send"]');
		expect(confirm).not.toBeNull();
		confirm!.click();
		confirm!.click();
		await flushPromises();
		expect(request.mock.calls.filter(([url]) => url.endsWith('/send'))).toHaveLength(1);
		expect(wrapper.text()).toContain('Delivery unknown');
		expect(wrapper.find('[data-testid="statement-review-send"]').exists()).toBe(false);
		expect(wrapper.find('[data-testid="statement-preview"]').exists()).toBe(false);
	} finally { wrapper.unmount(); }
});

it('discards the rejected draft and reloads the recipient after a preclaim conflict without sending', async () => {
	const { default: StatementPanel } = await import('~/components/Affiliate/StatementPanel.vue');
	const changed = { ...recipient, masked_email: 'n***@example.test' };
	const deliveries = vi.fn();
	let currentRecipient = recipient;
	const request = vi.fn(async (url: string) => {
		if (url.endsWith('/statement-recipient')) return currentRecipient;
		if (url.endsWith('/statements')) return { statements: [] };
		if (url.endsWith('/preview')) return currentRecipient === recipient ? preview : { ...preview, ...currentRecipient, id: 's2' };
		if (url.endsWith('/s1/send')) {
			currentRecipient = changed;
			throw Object.assign(new Error('HTTP 409'), { data: { statusCode: 409, data: { error: { statusCode: 409, message: 'Statement recipient changed', metadata: { code: 'AFFILIATE_STATEMENT_RECIPIENT_CHANGED' } } } } });
		}
		if (url.endsWith('/send')) deliveries(url);
	});
	vi.stubGlobal('$fetch', request);
	const wrapper = await mountSuspended(StatementPanel, { attachTo: document.body, props: { affiliateId: 'a1', filters, canEdit: true, isAdmin: false } });
	try {
		await flushPromises();
		await wrapper.get('[data-testid="statement-preview"]').trigger('click');
		await flushPromises();
		await wrapper.get('[data-testid="statement-review-send"]').trigger('click');
		document.querySelector<HTMLButtonElement>('[data-testid="statement-confirm-send"]')!.click();
		await flushPromises();
		expect(wrapper.text()).toContain('The recipient changed. Check the address and create a new preview.');
		expect(wrapper.text()).not.toContain('Delivery unknown');
		expect(wrapper.text()).not.toContain(recipient.masked_email);
		expect(wrapper.text()).toContain(changed.masked_email);
		expect(wrapper.find('[data-testid="statement-review-send"]').exists()).toBe(false);
		expect(request.mock.calls.filter(([url]) => url.endsWith('/statement-recipient'))).toHaveLength(2);
		await wrapper.get('[data-testid="statement-preview"]').trigger('click');
		await flushPromises();
		expect(wrapper.find('[data-testid="statement-review-send"]').exists()).toBe(true);
		expect(request.mock.calls.filter(([url]) => url.endsWith('/send'))).toEqual([[`${root}/a1/statements/s1/send`, expect.objectContaining({ retry: 0 })]]);
		expect(deliveries).not.toHaveBeenCalled();
	} finally { wrapper.unmount(); }
});

it('lets report viewers search affiliates and select a later-page event without the Events API', async () => {
	const { default: CommissionReport } = await import('~/components/Affiliate/CommissionReport.vue');
	const optionsUrl = `${root}/commission-report/options`;
	const request = vi.fn(async (url: string, options: { query?: Record<string, unknown> }) => {
		if (url.endsWith('/commission-report')) return { ...report, total: 1 };
		if (url === optionsUrl && options.query?.kind === 'affiliate') {
			return options.query.search === 'Robin' ? { items: [{ id: 'a1', label: 'Robin' }], has_more: false } : { items: [], has_more: false };
		}
		if (url === optionsUrl && options.query?.kind === 'event') {
			return options.query.page === 1 ? { items: [{ id: 'e0', label: 'Trail Run' }], has_more: true } : { items: [{ id: 'e1', label: 'City Run' }], has_more: false };
		}
		if (url.endsWith('/statement-recipient')) return recipient;
		if (url.endsWith('/statements')) return { statements: [] };
		throw new Error(`Forbidden for report viewer: ${url}`);
	});
	vi.stubGlobal('$fetch', request);
	const wrapper = await mountSuspended(CommissionReport, { attachTo: document.body, props: { canEdit: false, isAdmin: false } });
	async function choose(selector: string, text: string) {
		const button = wrapper.findAll(selector).at(-1)!;
		await button.trigger('keydown', { key: 'ArrowDown' });
		const option = await vi.waitFor(() => {
			const item = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(element => element.textContent?.trim() === text);
			expect(item).toBeDefined();
			return item!;
		});
		option.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await flushPromises();
	}
	try {
		await wrapper.get('input[type="search"]').setValue(' Robin ');
		await vi.waitFor(() => expect(request).toHaveBeenCalledWith(optionsUrl, expect.objectContaining({ query: { kind: 'affiliate', search: 'Robin', page: 1 } })));
		await choose('form > div > div:first-child [role="combobox"]', 'Robin');
		await choose('[data-testid="commission-category"]', 'Event');
		expect(request).toHaveBeenCalledWith(optionsUrl, expect.objectContaining({ query: { kind: 'event', search: '', page: 1 } }));
		const nextOptions = () => wrapper.findAll('button').find(button => button.text().trim() === 'Next options')!;
		await nextOptions().trigger('click');
		await flushPromises();
		expect(request).toHaveBeenCalledWith(optionsUrl, expect.objectContaining({ query: { kind: 'event', search: '', page: 2 } }));
		expect(nextOptions().attributes('disabled')).toBeDefined();
		await choose('[role="combobox"]', 'City Run');
		await wrapper.get('[data-testid="commission-filters"]').trigger('submit');
		await flushPromises();
		expect(request).toHaveBeenCalledWith(`${root}/commission-report`, expect.objectContaining({ query: { ...filters, affiliate_id: 'a1', category: 'event', event_id: 'e1', page: 1, page_size: 25 } }));
		expect(wrapper.find('[data-testid="statement-preview"]').exists()).toBe(false);
		await choose('[data-testid="commission-category"]', 'Product');
		await wrapper.get('[data-testid="commission-filters"]').trigger('submit');
		await flushPromises();
		expect(request).toHaveBeenCalledWith(`${root}/commission-report`, expect.objectContaining({ query: { ...filters, affiliate_id: 'a1', category: 'product', page: 1, page_size: 25 } }));
		await choose('[data-testid="commission-category"]', 'Event');
		await wrapper.get('[data-testid="commission-filters"]').trigger('submit');
		await flushPromises();
		expect(request).toHaveBeenCalledWith(`${root}/commission-report`, expect.objectContaining({ query: { ...filters, affiliate_id: 'a1', category: 'event', page: 1, page_size: 25 } }));
		expect(request.mock.calls.every(([url]) => url !== '/merchant/events' && url !== root)).toBe(true);
	} finally { wrapper.unmount(); }
});

it('offers a code challenge only to authorized admins, preserving leading zeros', async () => {
	const { default: StatementPanel } = await import('~/components/Affiliate/StatementPanel.vue');
	const request = vi.fn(async (url: string) => {
		if (url.endsWith('/statement-recipient')) return { ...recipient, verified: false };
		if (url.endsWith('/verify')) return recipient;
		return { statements: [] };
	});
	vi.stubGlobal('$fetch', request);
	const wrapper = await mountSuspended(StatementPanel, { props: { affiliateId: 'a1', filters, canEdit: true, isAdmin: false } });
	try {
		await flushPromises();
		expect(wrapper.find('[data-testid="statement-challenge"]').exists()).toBe(false);
		await wrapper.setProps({ isAdmin: true });
		await wrapper.get('[data-testid="statement-challenge"]').trigger('click');
		await flushPromises();
		await wrapper.get('input[data-testid="statement-code"]').setValue('012345');
		await wrapper.get('[data-testid="statement-verify"]').trigger('submit');
		await flushPromises();
		expect(request).toHaveBeenCalledWith(`${root}/a1/statement-recipient/verify`, expect.objectContaining({ method: 'POST', body: { code: '012345' } }));
		expect(wrapper.find('[data-testid="statement-preview"]').exists()).toBe(true);
	} finally { wrapper.unmount(); }
});
