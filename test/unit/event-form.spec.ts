import { describe, expect, it } from 'vitest';
import { ParticipantInformationPolicy } from 'yeppi-common';
import { eventDetailsPayload, eventScheduleValue, initialEventDetailsForm } from '~/utils/event-form';

const saved = {
	name: 'Night market',
	venue: 'Hall',
	description: '',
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
	it('keeps an unchanged schedule instant and treats a missing participant policy as inherit', () => {
		const form = initialEventDetailsForm(saved);
		expect(form.starts_at).toBe('2026-11-28T10:30');
		expect(form.participant_policy).toBe('inherit');
		expect(eventScheduleValue(form, 'starts_at', saved)).toBe(saved.starts_at);

		form.starts_at = '2026-11-28T11:30';
		expect(eventScheduleValue(form, 'starts_at', saved)).toBe('2026-11-28T03:30:00.000Z');
		expect(eventScheduleValue(form, 'early_bird_start')).toBeNull();
	});

	it('sends the same details payload for create and update, with inherit stored as null', () => {
		const form = initialEventDetailsForm(saved);
		const created = eventDetailsPayload(form, ['https://cdn.example/a.webp']);
		expect(created.participant_policy).toBeNull();
		expect(created.thumbnail_urls).toEqual(['https://cdn.example/a.webp']);
		expect(created.starts_at).toBe('2026-11-28T02:30:00.000Z');

		form.participant_policy = ParticipantInformationPolicy.ALL_PARTICIPANTS;
		const updated = eventDetailsPayload(form, ['https://cdn.example/a.webp'], saved);
		expect(updated.participant_policy).toBe(ParticipantInformationPolicy.ALL_PARTICIPANTS);
		expect(updated.starts_at).toBe(saved.starts_at);
	});
});
