import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import { UserRoles } from 'yeppi-common';
import Certificates from '~/components/Form/Event/Certificates.vue';
import Participants from '~/components/Form/Event/Participants.vue';
import { useAuthStore } from '~/stores/Auth/Auth';

const settings = { enabled: true, has_image: true, locked: false, prefix: 'C-', start_number: 1 };
const preflight = { limit: 50, total: 3, ready: 2, confirmation: 'fixture', ineligible: 1, missing_name: 0, missing_email: 0, sent: 0, sending: 0 };

function deferred<T>() {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>(done => {
		resolve = done;
	});
	return { promise, resolve };
}

async function mountCertificates(fetch: ReturnType<typeof vi.fn>) {
	vi.stubGlobal('$fetch', fetch);
	const wrapper = await mountSuspended(Certificates, {
		attachTo: document.body,
		props: { eventId: 'fixture-event', filters: { search: 'Ada' }, selected: ['A1'], disabled: false },
	});
	await flushPromises();
	return wrapper;
}

it.each([
	['download', 'all'],
	['download', 'selected'],
	['send', 'all'],
	['send', 'selected'],
])('moves focus into the async %s review (%s) and back on cancel', async (action, selection) => {
	const result = deferred<typeof preflight>();
	const fetch = vi.fn(async (url: string) => url.endsWith('/preflight') ? result.promise : url.endsWith('/send') ? { batch: null } : settings);
	const wrapper = await mountCertificates(fetch);
	try {
		const trigger = action === 'send' && selection === 'selected'
			? wrapper.findAll<HTMLButtonElement>('button').find(button => button.text() === 'Send to selected')!.element
			: wrapper.get<HTMLButtonElement>(`[data-testid="certificate-${action}-${selection}"]`).element;
		trigger.focus();
		trigger.click();
		await flushPromises();
		expect(document.querySelector('[role="dialog"], [role="region"]')).toBeNull();
		result.resolve(preflight);
		const panel = await vi.waitFor(() => {
			const panel = document.querySelector(action === 'send' ? '[role="dialog"]' : '[role="region"]');
			expect(panel).not.toBeNull();
			return panel!;
		});
		const title = document.getElementById(panel.getAttribute('aria-labelledby') ?? '');
		expect(title?.textContent ?? '').toContain(action === 'send' ? 'Review email delivery' : 'Review PDF download');
		const scopeLabel = action === 'send' ? document.getElementById(panel.getAttribute('aria-describedby') ?? '') : title;
		expect(scopeLabel?.textContent ?? '').toContain(selection === 'selected' ? 'Only explicitly selected tickets' : 'All pages matching current filters');
		expect([...panel.querySelectorAll('dl > div')].some(row => row.querySelector('dt')?.textContent === 'Ready' && row.querySelector('dd')?.textContent === '2')).toBe(true);
		await vi.waitFor(() => {
			if (action === 'send') {
				expect(wrapper.element.contains(panel)).toBe(false);
				expect(panel.contains(document.activeElement)).toBe(true);
			} else {
				expect(document.activeElement).toBe(title);
			}
		});
		const cancel = [...panel.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Cancel')!;
		cancel.click();
		await vi.waitFor(() => {
			expect(panel.isConnected).toBe(false);
			expect(document.activeElement).toBe(trigger);
		});
		expect(fetch.mock.calls.filter(([url]) => url.endsWith('/preflight'))).toHaveLength(1);
	} finally {
		wrapper.unmount();
		vi.unstubAllGlobals();
	}
});

it.each(['enable', 'prefix', 'start number', 'artwork'])('blocks both reviews with unsaved %s until explicitly discarded', async (field) => {
	const fetch = vi.fn(async (url: string) => url.endsWith('/preflight') ? preflight : url.endsWith('/send') ? { batch: null } : settings);
	const wrapper = await mountCertificates(fetch);
	try {
		wrapper.get('details').element.open = true;
		const prefix = wrapper.get<HTMLInputElement>('input[maxlength="24"]');
		const start = wrapper.get<HTMLInputElement>('input[maxlength="9"]');
		const artwork = wrapper.get<HTMLInputElement>('input[type="file"]');
		const enable = wrapper.get('[role="switch"]');
		if (field === 'enable') await enable.trigger('click');
		if (field === 'prefix') await prefix.setValue('NEW-');
		if (field === 'start number') await start.setValue('23');
		if (field === 'artwork') {
			Object.defineProperty(artwork.element, 'files', { value: [new File(['fixture'], 'new.png', { type: 'image/png' })] });
			await artwork.trigger('change');
		}
		const print = wrapper.get<HTMLButtonElement>('[data-testid="certificate-download-all"]').element;
		const send = wrapper.get<HTMLButtonElement>('[data-testid="certificate-send-all"]').element;
		print.click();
		send.click();
		expect(fetch.mock.calls.some(([url]) => url.endsWith('/preflight'))).toBe(false);
		expect(print.disabled && send.disabled).toBe(true);
		expect(wrapper.text()).toContain('Save or discard your unsaved certificate settings');
		await wrapper.findAll('button').find(button => button.text() === 'Discard unsaved changes')!.trigger('click');
		expect(enable.attributes('aria-checked')).toBe('true');
		expect(prefix.element.value).toBe('C-');
		expect(start.element.value).toBe('1');
		expect(wrapper.get<HTMLInputElement>('input[type="file"]').element.files).toHaveLength(0);
		expect(print.disabled || send.disabled).toBe(false);
		print.click();
		await flushPromises();
		expect(wrapper.get('[role="region"]').text()).toContain('This review uses saved certificate settings.');
	} finally {
		wrapper.unmount();
		vi.unstubAllGlobals();
	}
});

it.each(['Save certificate settings', 'Discard unsaved changes'])('can use %s when dirty settings are collapsed', async (action) => {
	const fetch = vi.fn(async (url: string, options?: { method?: string }) => {
		if (url.endsWith('/preflight')) return preflight;
		if (url.endsWith('/send')) return { batch: null };
		return options?.method === 'PUT' ? { ...settings, prefix: 'NEW-' } : settings;
	});
	const wrapper = await mountCertificates(fetch);
	try {
		const buttons = (label: string) => wrapper.findAll<HTMLButtonElement>('button').filter(button => button.text() === label);
		const details = wrapper.get('details').element;
		const form = wrapper.get<HTMLFormElement>('form').element;
		const prefix = wrapper.get<HTMLInputElement>('input[maxlength="24"]');
		const print = wrapper.get<HTMLButtonElement>('[data-testid="certificate-download-all"]').element;
		const send = wrapper.get<HTMLButtonElement>('[data-testid="certificate-send-all"]').element;
		expect(details.contains(buttons('Save certificate settings')[0]!.element)).toBe(true);
		expect(buttons('Discard unsaved changes')).toHaveLength(0);
		details.open = true;
		await prefix.setValue('NEW-');
		details.open = false;
		await flushPromises();

		expect(details.open).toBe(false);
		const warning = wrapper.get('[role="status"]');
		expect(warning.text()).toContain('Save or discard your unsaved certificate settings');
		expect(details.contains(warning.element)).toBe(false);
		expect(print.disabled && send.disabled).toBe(true);
		const getDirtyAction = (label: string) => {
			const matches = buttons(label);
			expect(matches).toHaveLength(1);
			const button = matches[0]!.element;
			expect(details.contains(button), `${label} is inside the closed settings`).toBe(false);
			expect(button.disabled).toBe(false);
			expect(button.tabIndex).toBe(0);
			button.focus();
			expect(document.activeElement).toBe(button);
			return button;
		};
		const save = getDirtyAction('Save certificate settings');
		const discard = getDirtyAction('Discard unsaved changes');
		expect(save.type).toBe('submit');
		expect(save.form).toBe(form);
		const saving = action === 'Save certificate settings';
		(saving ? save : discard).click();
		await flushPromises();

		const puts = fetch.mock.calls.filter(([, options]) => options?.method === 'PUT');
		if (saving) {
			expect(puts).toEqual([['/merchant/events/fixture-event/tickets/certificates', {
				method: 'PUT', body: { enabled: true, prefix: 'NEW-', start_number: 1, image_base64: undefined },
			}]]);
		} else {
			expect(puts).toHaveLength(0);
		}
		expect(prefix.element.value).toBe(saving ? 'NEW-' : 'C-');
		expect(wrapper.text()).not.toContain('Save or discard your unsaved certificate settings');
		expect(buttons('Save certificate settings')).toHaveLength(1);
		expect(details.contains(buttons('Save certificate settings')[0]!.element)).toBe(true);
		expect(buttons('Discard unsaved changes')).toHaveLength(0);
		expect(print.disabled || send.disabled).toBe(false);
		print.click();
		await flushPromises();
		expect(wrapper.get('[role="region"]').text()).toContain('This review uses saved certificate settings.');
	} finally {
		wrapper.unmount();
		vi.unstubAllGlobals();
	}
});

it('keeps a failed draft and blocks review while saving, then permits a fresh review after saving', async () => {
	const pending = deferred<typeof settings>();
	let saves = 0;
	const fetch = vi.fn(async (url: string, options?: { method?: string }) => {
		if (url.endsWith('/preflight')) return preflight;
		if (url.endsWith('/send')) return { batch: null };
		if (options?.method === 'PUT') {
			if (++saves === 1) throw new Error('Fixture failure');
			return pending.promise;
		}
		return settings;
	});
	const wrapper = await mountCertificates(fetch);
	try {
		const prefix = wrapper.get<HTMLInputElement>('input[maxlength="24"]');
		await prefix.setValue('NEW-');
		await wrapper.get('form').trigger('submit');
		await flushPromises();
		expect(prefix.element.value).toBe('NEW-');
		expect(wrapper.get('[role="alert"]').text()).toContain('could not be completed');
		const print = wrapper.get<HTMLButtonElement>('[data-testid="certificate-download-all"]').element;
		expect(print.disabled).toBe(true);
		await wrapper.get('form').trigger('submit');
		await wrapper.get('form').trigger('submit');
		print.click();
		expect(saves).toBe(2);
		expect(wrapper.findAll<HTMLButtonElement>('button').find(button => button.text() === 'Discard unsaved changes')?.element.disabled).toBe(true);
		pending.resolve({ ...settings, prefix: 'NEW-' });
		await flushPromises();
		expect(print.disabled).toBe(false);
		print.click();
		await flushPromises();
		expect(fetch.mock.calls.filter(([url]) => url.endsWith('/preflight'))).toHaveLength(1);
		expect(wrapper.get('[data-testid="certificate-confirm"]').text()).toContain('Generate PDF');
	} finally {
		wrapper.unmount();
		vi.unstubAllGlobals();
	}
});

it('ignores a pending preflight if the roster scope changes and then returns to its original value', async () => {
	const result = deferred<typeof preflight>();
	const fetch = vi.fn(async (url: string) => url.endsWith('/preflight') ? result.promise : url.endsWith('/send') ? { batch: null } : settings);
	const wrapper = await mountCertificates(fetch);
	try {
		await wrapper.get('[data-testid="certificate-send-all"]').trigger('click');
		await wrapper.setProps({ filters: { search: 'Bau' } });
		await wrapper.setProps({ filters: { search: 'Ada' } });
		result.resolve(preflight);
		await flushPromises();
		expect(document.querySelector('[role="dialog"]')).toBeNull();
		expect(wrapper.get<HTMLButtonElement>('[data-testid="certificate-send-all"]').element.disabled).toBe(false);
	} finally {
		wrapper.unmount();
		vi.unstubAllGlobals();
	}
});

it('invalidates a completed review when settings change, even if the edit is reverted', async () => {
	const fetch = vi.fn(async (url: string) => url.endsWith('/preflight') ? preflight : url.endsWith('/send') ? { batch: null } : settings);
	const wrapper = await mountCertificates(fetch);
	try {
		await wrapper.get('[data-testid="certificate-download-all"]').trigger('click');
		await flushPromises();
		const confirm = wrapper.get<HTMLButtonElement>('[data-testid="certificate-confirm"]').element;
		const prefix = wrapper.get<HTMLInputElement>('input[maxlength="24"]');
		// Try to confirm in the same tick as the edit, before Vue rerenders the buttons.
		prefix.element.value = 'NEW-';
		prefix.element.dispatchEvent(new Event('input', { bubbles: true }));
		confirm.click();
		await prefix.setValue('C-');
		expect(fetch.mock.calls.some(([url]) => url.endsWith('/download'))).toBe(false);
		expect(wrapper.find('[data-testid="certificate-confirm"]').exists()).toBe(false);
		await wrapper.get('[data-testid="certificate-download-all"]').trigger('click');
		await flushPromises();
		expect(fetch.mock.calls.filter(([url]) => url.endsWith('/preflight'))).toHaveLength(2);
	} finally {
		wrapper.unmount();
		vi.unstubAllGlobals();
	}
});

it('selects certificates across orders and pages without changing refund selection or applying hidden filters', async () => {
	const auth = useAuthStore();
	auth.$patch({ user: { role: UserRoles.MERCHANT_ADMIN } });
	const filters = { search: 'Ada', payment: 'all', attendance: 'all', ticket_type_id: 'all', sort: 'newest' };
	const complete = { id: 'fixture-batch', state: 'complete', total: 2, sent: 1, failed: 1, skipped: 0, uncertain: 0, pending: 0, in_flight: 0 };
	let batch: Record<string, unknown> | null = null;
	let overCap = true;
	const fetch = vi.fn(async (url: string, options?: { method?: string }) => {
		if (url.endsWith('/preflight')) return { limit: overCap ? 1000 : 50, total: overCap ? 1001 : 2, ready: overCap ? 1001 : 2, confirmation: 'abcdef', ineligible: 0, missing_name: 0, missing_email: 0, sent: 0, sending: 0 };
		if (url.endsWith('/send')) {
			if (options?.method === 'POST') {
				batch = { ...complete, state: 'running', sent: 0, failed: 0, pending: 1, in_flight: 1 };
				return batch;
			}
			return { batch };
		}
		return { enabled: true, has_image: true, locked: false, prefix: 'C-', start_number: 1 };
	});
	vi.stubGlobal('$fetch', fetch);
	const row = (id: string, name: string) => ({ id, order_no: id, participant_name: name, ticket_type_name: 'VIP', created_at: '2026-12-01', first_check_in_at: '2026-12-01', payment_status: 'paid', status: 'checked_out', record_type: 'order' });
	const ada = row('A1', 'Ada');
	const bau = row('B2', 'Bau');
	const props = {
		eventId: 'event1', ticketTypes: [], result: { tickets: [ada], total: 40, registered: 40, attended: 40 },
		selected: [ada], page: 1, filters, query: { search: 'Ada', sort: 'newest' }, busy: false, failed: false, full: true,
	};
	let wrapper = await mountSuspended(Participants, { props });
	try {
		await flushPromises();
		await wrapper.get('[data-testid="certificate-ticket"]').trigger('click');
		await wrapper.setProps({ page: 2, result: { tickets: [bau], total: 40, registered: 40, attended: 40 } });
		await wrapper.get('[data-testid="certificate-ticket"]').trigger('click');
		expect(wrapper.emitted('toggle')).toBeUndefined();
		expect(wrapper.get('[aria-label="Select ticket for Bau"]').attributes('disabled')).toBeDefined();
		expect(wrapper.get('[aria-label="Select certificate for Bau"]').attributes('aria-checked')).toBe('true');
		await wrapper.get('[data-testid="certificate-download-selected"]').trigger('click');
		await flushPromises();
		expect(fetch).toHaveBeenLastCalledWith('/merchant/events/event1/tickets/certificates/preflight', {
			method: 'POST', body: { action: 'download', scope: { ticket_ids: ['A1', 'B2'] } },
		});
		expect(wrapper.text()).toContain('Up to 1000 ready certificates per batch. Narrow the filters or select a smaller batch.');
		expect(wrapper.get<HTMLButtonElement>('[data-testid="certificate-confirm"]').element.disabled).toBe(true);
		overCap = false;
		await wrapper.setProps({ query: { sort: 'newest' }, filters: { ...filters, search: '' } });
		expect(wrapper.get<HTMLButtonElement>('[data-testid="certificate-download-selected"]').element.disabled).toBe(true);
		await wrapper.get('[data-testid="certificate-send-all"]').trigger('click');
		await flushPromises();
		expect(fetch).toHaveBeenLastCalledWith('/merchant/events/event1/tickets/certificates/preflight', {
			method: 'POST', body: { action: 'send', scope: { filters: { sort: 'newest' } } },
		});
		expect(fetch.mock.calls.every(([url, options]) => !url.endsWith('/send') || options?.method !== 'POST')).toBe(true);
		const sendConfirm = await vi.waitFor(() => {
			const button = document.querySelector<HTMLButtonElement>('[role="dialog"] [data-testid="certificate-confirm"]');
			expect(button?.disabled).toBe(false);
			return button!;
		});
		sendConfirm.click();
		await flushPromises();
		expect(fetch).toHaveBeenCalledWith('/merchant/events/event1/tickets/certificates/send', {
			method: 'POST', body: { scope: { filters: { sort: 'newest' } }, confirmation: 'abcdef', batch_id: expect.stringMatching(/^[a-f0-9-]{36}$/) }, retry: 0,
		});
		wrapper.unmount();
		wrapper = await mountSuspended(Participants, { props });
		await flushPromises();
		expect(wrapper.text()).toContain('Email batch in progress');
		expect(wrapper.get<HTMLButtonElement>('[data-testid="certificate-send-all"]').element.disabled).toBe(true);
		batch = complete;
		await vi.waitFor(() => expect(wrapper.text()).toContain('Sent: 1 · Failed: 1'), { timeout: 4000 });
	} finally {
		wrapper.unmount();
		vi.unstubAllGlobals();
		auth.$reset();
	}
});
