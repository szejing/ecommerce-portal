import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import RequestsPage from '~/pages/marketing/affiliates/requests.vue';

const state = vi.hoisted(() => ({ canEdit: false }));
mockNuxtImport('useAuthStore', () => () => ({ canUseStaffPermission: () => state.canEdit }));
mockNuxtImport('usePlatformShell', () => () => ({ platform: { value: 'wemotoo' } }));

const path = '/merchant/affiliates/requests';
const row = { id: 'request-1', customer_no: 'C1', customer_name: 'Workshop customer', status: 'pending', created_at: '2026-12-30T00:00:00Z', affiliate_id: null };
const queue = { requests: [row], total: 1, page_size: 25 };
const config = { global: { stubs: { ZPagePanel: { template: '<main><slot /></main>' } } }, attachTo: document.body };

afterEach(() => vi.unstubAllGlobals());

it('lists requests for view-only staff without exposing any decisions', async () => {
	state.canEdit = false;
	const fetch = vi.fn(async () => queue);
	vi.stubGlobal('$fetch', fetch);
	const wrapper = await mountSuspended(RequestsPage, config);
	try {
		await vi.waitFor(() => expect(wrapper.text()).toContain('Workshop customer'));
		expect(fetch).toHaveBeenCalledWith(path, expect.objectContaining({ query: { status: 'pending', page: 1 } }));
		expect(wrapper.text()).not.toContain('Approve');
		expect(wrapper.text()).not.toContain('Reject');
	} finally { wrapper.unmount(); }
});

it('requires confirmation, keeps the modal on failure and refreshes the queue after approval', async () => {
	state.canEdit = true;
	let approved = false;
	let attempts = 0;
	const fetch = vi.fn(async (url: string) => {
		if (url === path) return approved ? { ...queue, requests: [], total: 0 } : queue;
		if (url === '/merchant/affiliates/tiers') return { tiers: [{ id: 1, name: 'Starter' }] };
		if (url === `${path}/${row.id}`) {
			if (++attempts === 1) throw { data: { error: { message: 'Affiliate tier not found', statusCode: 404 } } };
			approved = true;
			return { status: 'approved' };
		}
	});
	vi.stubGlobal('$fetch', fetch);
	const wrapper = await mountSuspended(RequestsPage, config);
	try {
		await vi.waitFor(() => expect(wrapper.text()).toContain('Workshop customer'));
		const approve = wrapper.findAll('button').find(button => button.text() === 'Approve')!;
		await approve.trigger('click');
		await flushPromises();
		expect(attempts).toBe(0);
		const dialog = document.querySelector('[role="dialog"]')!;
		expect(dialog.textContent).toContain('No initial tier');
		const confirm = [...dialog.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Approve')!;
		confirm.click();
		await vi.waitFor(() => expect(dialog.textContent).toContain('Affiliate tier not found'));
		confirm.click();
		await vi.waitFor(() => expect(wrapper.text()).toContain('No requests with this status.'));
		expect(fetch).toHaveBeenCalledWith(`${path}/${row.id}`, { method: 'PATCH', body: { decision: 'approved', tier_id: undefined } });
		expect(attempts).toBe(2);
	} finally { wrapper.unmount(); }
});

it('keeps the conflict message and returns to the last Pending page when the current page disappears', async () => {
	state.canEdit = true;
	const firstPageRow = { ...row, id: 'request-2', customer_name: 'Another customer' };
	const conflictMessage = 'This affiliate request has already been reviewed';
	let reviewed = false;
	const fetch = vi.fn(async (url: string, options?: { query?: { page: number } }) => {
		if (url === path) {
			const requests = options?.query?.page === 2 ? (reviewed ? [] : [row]) : [firstPageRow];
			return { requests, total: reviewed ? 1 : 2, page_size: 1 };
		}
		if (url === `${path}/${row.id}`) {
			reviewed = true;
			throw { statusCode: 409, data: { data: { error: { message: conflictMessage, statusCode: 409 } } } };
		}
	});
	vi.stubGlobal('$fetch', fetch);
	const wrapper = await mountSuspended(RequestsPage, config);
	try {
		await vi.waitFor(() => expect(wrapper.text()).toContain('Another customer'));
		await wrapper.findAll('button').find(button => button.text() === '2')!.trigger('click');
		await vi.waitFor(() => expect(wrapper.text()).toContain('Workshop customer'));
		await wrapper.findAll('button').find(button => button.text() === 'Reject')!.trigger('click');
		const dialog = await vi.waitFor(() => {
			const dialog = document.querySelector('[role="dialog"]');
			expect(dialog).not.toBeNull();
			return dialog!;
		});
		const confirm = [...dialog.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Reject')!;
		confirm.click();
		await vi.waitFor(() => {
			expect(dialog.querySelector('[role="alert"]')?.textContent).toBe(conflictMessage);
			expect(wrapper.text()).not.toContain('Workshop customer');
			expect(wrapper.text()).toContain('Another customer');
		});
		expect(confirm.disabled).toBe(true);
		expect(document.querySelector('[role="dialog"]')).toBe(dialog);
		expect(fetch.mock.calls.filter(([url]) => url === path).map(([, options]) => options?.query)).toEqual([
			{ status: 'pending', page: 1 }, { status: 'pending', page: 2 },
			{ status: 'pending', page: 2 }, { status: 'pending', page: 1 },
		]);
	} finally { wrapper.unmount(); }
});
