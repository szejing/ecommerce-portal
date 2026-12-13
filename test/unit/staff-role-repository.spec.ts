import { afterEach, describe, expect, it, vi } from 'vitest';
import StaffRoleModule from '../../app/repository/modules/staff-role/staff-role';

describe('Staff Role repository', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('loads a role by its ID for the detail page', async () => {
		const role = { id: 'role-1', name: 'Stylist', role_type: 'service_provider', permissions: ['appointments.view_own'] };
		const fetch = vi.fn().mockResolvedValue({ role });
		vi.stubGlobal('$fetch', fetch);

		await expect(new StaffRoleModule().get(role.id)).resolves.toEqual({ role });
		expect(fetch).toHaveBeenCalledWith('/merchant/staff-roles/role-1', expect.objectContaining({ method: 'GET' }));
	});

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
