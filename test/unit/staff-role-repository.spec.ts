import { afterEach, describe, expect, it, vi } from 'vitest';
import StaffRoleModule from '../../app/repository/modules/staff-role/staff-role';

describe('Staff Role repository', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('loads later roster pages so a large role can still be configured', async () => {
		const roster = Array.from({ length: 101 }, (_, index) => ({
			id: String(index),
			name: `Staff ${index}`,
			effective_from: '2026-12-10',
		}));
		const fetch = vi
			.fn()
			.mockResolvedValueOnce({ members: roster.slice(0, 100) })
			.mockResolvedValueOnce({ members: roster.slice(100) });
		vi.stubGlobal('$fetch', fetch);

		const result = await new StaffRoleModule().members('stylist');

		expect(result.members).toEqual(roster);
		expect(fetch).toHaveBeenNthCalledWith(2, '/merchant/staff-roles/stylist/members', expect.objectContaining({
			method: 'GET',
			query: { limit: 100, offset: 100 },
		}));
	});
});
