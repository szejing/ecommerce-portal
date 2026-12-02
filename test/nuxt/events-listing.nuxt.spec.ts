import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { defineComponent, nextTick, ref, type Ref } from 'vue';
import EventsListing from '~/pages/events/index.vue';

const fetchMock = vi.hoisted(() => vi.fn());
mockNuxtImport('useFetch', () => fetchMock);
const Panel = defineComponent({ template: '<div><slot name="navbar-right" /><slot name="toolbar" /><slot /></div>' });
const Input = defineComponent({
	props: ['modelValue'], emits: ['update:modelValue'],
	template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)">',
});
const Select = defineComponent({
	props: ['modelValue', 'items'], emits: ['update:modelValue'],
	template: '<select :value="modelValue" @change="$emit(\'update:modelValue\', typeof modelValue === \'number\' ? Number($event.target.value) : $event.target.value)"><option v-for="item in items" :key="item.value ?? item" :value="item.value ?? item">{{ item.label ?? item }}</option></select>',
});
const Drawer = defineComponent({ props: ['open'], emits: ['update:open'], template: '<div><slot /><div v-if="open"><slot name="body" /><slot name="footer" /></div></div>' });
const Toolbar = defineComponent({ props: ['modelValue', 'pageSizeOptions'], emits: ['update:modelValue'], template: '<div />' });
const Pagination = defineComponent({ props: ['page'], emits: ['update:page'], template: '<div />' });

afterEach(() => vi.useRealTimers());

describe('event listing controls', () => {
	it('debounces search, resets pagination, combines status, changes page size and clears filters', async () => {
		let query!: Ref<{ skip: number; take: number; search?: string; status?: string }>;
		fetchMock.mockImplementation((_url, options) => {
			query = options.query;
			return { data: ref({ events: [{ id: 'one', name: 'Gala', venue: 'Hall', status: 'draft', starts_at: '2026-12-01T00:00:00Z', timezone: 'UTC' }], total: 90 }), status: ref('success'), error: ref(null), refresh: vi.fn() };
		});
		const wrapper = await mountSuspended(EventsListing, { global: { stubs: {
			ZPagePanel: Panel, UInput: Input, USelect: Select, ZTableToolbar: Toolbar, ZPagination: Pagination,
			ZCreateButton: true, ZRecordLink: true, UTable: true, UDrawer: Drawer,
		} } });
		vi.useFakeTimers();
		expect(query.value).toEqual({ skip: 0, take: 15 });
		expect(wrapper.findComponent(Toolbar).props('pageSizeOptions')).toEqual([15, 30, 50]);
		wrapper.findComponent(Pagination).vm.$emit('update:page', 3);
		await nextTick();
		expect(query.value.skip).toBe(30);
		await wrapper.get('#events-listing-search').setValue('Ga');
		await wrapper.get('#events-listing-search').setValue('Gala');
		expect(query.value.search).toBeUndefined();
		await vi.advanceTimersByTimeAsync(300);
		expect(query.value).toMatchObject({ search: 'Gala', skip: 0, take: 15 });
		await wrapper.get('#events-listing-status').setValue('published');
		await vi.advanceTimersByTimeAsync(300);
		expect(query.value).toMatchObject({ search: 'Gala', status: 'published' });
		wrapper.findComponent(Pagination).vm.$emit('update:page', 2);
		wrapper.findComponent(Toolbar).vm.$emit('update:modelValue', 50);
		await nextTick();
		expect(query.value).toMatchObject({ skip: 0, take: 50, search: 'Gala', status: 'published' });
		const clear = wrapper.findAll('button').find(button => button.text() === 'Clear');
		expect(clear).toBeDefined();
		await clear!.trigger('click');
		expect(query.value.search).toBeUndefined();
		expect(query.value.status).toBeUndefined();
		expect(query.value.skip).toBe(0);
		expect(wrapper.findAll('button').some(button => button.text() === 'Refresh')).toBe(false);
		// Mobile filters apply on confirmation, and page size is available in More.
		wrapper.findComponent(Drawer).vm.$emit('update:open', true);
		await nextTick();
		await wrapper.get('#events-mobile-status').setValue('draft');
		expect(query.value.status).toBeUndefined();
		expect(query.value.take).toBe(50);
		await wrapper.findAll('button').find(button => button.text() === 'Apply')!.trigger('click');
		expect(query.value).toMatchObject({ skip: 0, take: 50, status: 'draft' });
		wrapper.getComponent({ name: 'ZListingActions' }).vm.$emit('update:pageSize', 30);
		await nextTick();
		expect(query.value).toMatchObject({ skip: 0, take: 30, status: 'draft' });
		expect(wrapper.findComponent(Drawer).props('open')).toBe(false);
		wrapper.findComponent(Drawer).vm.$emit('update:open', true);
		await nextTick();
		await wrapper.get('#events-mobile-status').setValue('cancelled');
		wrapper.findComponent(Drawer).vm.$emit('update:open', false);
		await nextTick();
		wrapper.findComponent(Drawer).vm.$emit('update:open', true);
		await nextTick();
		expect((wrapper.get('#events-mobile-status').element as HTMLSelectElement).value).toBe('draft');
		await wrapper.get('#events-mobile-search').setValue('Hall');
		await vi.advanceTimersByTimeAsync(300);
		expect(query.value).toMatchObject({ search: 'Hall', status: 'draft', take: 30, skip: 0 });
		wrapper.unmount();
	});
});
