import { mountSuspended } from '@nuxt/test-utils/runtime';
import { ParticipantInformationPolicy } from 'yeppi-common';
import { reactive } from 'vue';
import { describe, expect, it } from 'vitest';
import AdditionalSettings from '~/components/Z/Input/Event/AdditionalSettingSection.vue';
import { initialEventDetailsForm } from '~/utils/event-form';

const policies = [
	{ label: 'Just the buyer', help: 'One set of details per order.', value: 'inherit' as const },
	{ label: 'Everyone attending', help: 'One set of details per ticket.', value: ParticipantInformationPolicy.ALL_PARTICIPANTS },
];

describe('Event additional settings', () => {
	it('shows both explanations and keeps the inherited choice until staff select another option', async () => {
		const state = reactive(initialEventDetailsForm());
		const wrapper = await mountSuspended(AdditionalSettings, { props: { state, policies } });
		const options = wrapper.findAll('[role="radio"]');
		expect(options).toHaveLength(2);
		expect(options[0]!.attributes('aria-checked')).toBe('true');
		expect(state.participant_policy).toBe('inherit');
		for (const policy of policies) expect(wrapper.text()).toContain(policy.help);
		await options[1]!.trigger('click');
		expect(state.participant_policy).toBe(ParticipantInformationPolicy.ALL_PARTICIPANTS);
		expect(options[0]!.attributes('aria-checked')).toBe('false');
		for (const policy of policies) expect(wrapper.text()).toContain(policy.help);
	});

	it('keeps all three requirement choices independent of storefront settings', async () => {
		const state = reactive(initialEventDetailsForm());
		const wrapper = await mountSuspended(AdditionalSettings, { props: { state, policies } });
		const choices = wrapper.findAll('[role="checkbox"]');
		expect(choices).toHaveLength(3);
		await choices[1]!.trigger('click');
		expect(state.require_ic_no).toBe(true);
		expect(state.require_license_photo).toBe(false);
		expect(state.require_vehicle).toBe(false);
		await wrapper.get('[role="switch"]').trigger('click');
		expect(state.show_joining_count).toBe(true);
		expect(state.require_ic_no).toBe(true);
		await wrapper.get('input[type="url"]').setValue('https://example.com/live');
		expect(state.livestream_url).toBe('https://example.com/live');
	});

	it('disables the controls when cancelled', async () => {
		const state = reactive(initialEventDetailsForm());
		const wrapper = await mountSuspended(AdditionalSettings, { props: { state, policies, cancelled: true } });
		const controls = wrapper.findAll('[role="checkbox"], [role="switch"], [role="radio"], input[type="url"]');
		expect(controls).toHaveLength(7);
		for (const control of controls) expect(control.attributes('disabled')).toBeDefined();
	});
});
