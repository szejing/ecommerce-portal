import type { EventStatus } from 'yeppi-common';

export type EventExportOptions = {
	start_date?: string;
	end_date?: string;
	status?: EventStatus;
	sort: 'starts_desc' | 'starts_asc';
};

export function useEventExport(eventId?: string) {
	const loading = ref(false);
	const message = ref('');

	async function exportCsv(options: EventExportOptions | Record<string, string>): Promise<boolean> {
		if (loading.value) return false;
		message.value = '';
		loading.value = true;
		try {
			const endpoint = eventId ? `/merchant/events/${eventId}/tickets/participants/export` : '/merchant/events/export';
			const csv = await $fetch<string>(endpoint, { query: options, responseType: 'text' });
			if (!csv.trim()) {
				message.value = 'eventManagement.export.noMatches';
				return false;
			}
			const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
			const link = document.createElement('a');
			link.href = url;
			link.download = eventId ? 'participants.csv' : 'events.csv';
			document.body.appendChild(link);
			link.click();
			link.remove();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
			return true;
		} catch {
			message.value = 'eventManagement.export.failed';
			return false;
		} finally {
			loading.value = false;
		}
	}

	return { loading, message, exportCsv };
}
