import { describe, expect, it } from 'vitest';
import { visitorDailyCsv } from '~/utils/visitor-analytics';

describe('visitorDailyCsv', () => {
	it('preserves daily counts, overlapping groups, and tracked zero days', () => {
		const csv = visitorDailyCsv([
			{ date: '2026-11-29', visitors: 1, new_visitors: 1, returning_visitors: 1, visits: 2 },
			{ date: '2026-11-30', visitors: 0, new_visitors: 0, returning_visitors: 0, visits: 0 },
		]);

		expect(csv).toBe('date,visitors,new_visitors,returning_visitors,visits\r\n2026-11-29,1,1,1,2\r\n2026-11-30,0,0,0,0\r\n');
	});
});
