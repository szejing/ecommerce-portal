import { UserRoles } from 'yeppi-common';
import { useAuthStore } from '~/stores/Auth/Auth';

export function useEventPermissions() {
	const auth = useAuthStore();
	const canEdit = computed(() => auth.canUseStaffPermission('events.edit'));
	const canDelete = computed(() => auth.canUseStaffPermission('events.delete'));
	const full = computed(() => auth.hasCustomStaffRoles
		? auth.canUseStaffPermission('events.view') && canEdit.value && canDelete.value
		: auth.user?.role === UserRoles.MERCHANT_ADMIN || auth.user?.role === UserRoles.SUPER_ADMIN);
	return { canEdit, canDelete, full };
}
