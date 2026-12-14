import { expect, it, vi } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { nextTick } from 'vue';
import TicketType from '~/components/Z/Modal/Event/TicketType.vue';
import { blankEventTicketType } from '~/utils/event-form';

it('distinguishes sold out, unlimited and custom ticket limits', async () => {
	const save = vi.fn(async () => '');
	const wrapper = await mountSuspended(TicketType, {
		props: { ticket: { ...blankEventTicketType(), name: 'VIP', currency_code: 'SGD', capacity: 0, entry_limit: 1 }, save },
		global: { stubs: {
			UModal: { template: '<div><slot name="body"/><slot name="footer"/></div>' },
			ZInputProductLongDescriptionEditor: true,
			USelect: true,
		} },
	});
	expect(wrapper.find('input[maxlength="3"]').exists()).toBe(false);
	const [capacity, entry] = wrapper.findAllComponents({ name: 'USelect' });
	expect(capacity!.props('modelValue')).toBe('soldOut');
	expect(entry!.props('modelValue')).toBe('single');
	capacity!.vm.$emit('update:modelValue', 'limited');
	entry!.vm.$emit('update:modelValue', 'multiple');
	await nextTick();
	const submit = wrapper.findAll('button').at(-1)!;
	await submit.trigger('click');
	expect(save).not.toHaveBeenCalled();
	await wrapper.get('input[inputmode="numeric"][min="1"]').setValue('100');
	await wrapper.get('input[inputmode="numeric"][min="2"]').setValue('3');
	await submit.trigger('click');
	expect(save).toHaveBeenCalledWith(expect.objectContaining({ input: expect.objectContaining({ currency_code: 'SGD', capacity: 100, entry_limit: 3 }) }));
});
