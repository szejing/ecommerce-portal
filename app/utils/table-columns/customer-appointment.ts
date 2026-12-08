import { h } from 'vue';
import type { TableColumn } from '@nuxt/ui';
import { isSameDate } from 'yeppi-common';
import { UBadge } from '#components';
import { getAppointmentStatusColor } from '~/utils/options';
import type { Appointment } from '~/utils/types/appointment';
import { getSortableHeader, headerCell } from './styles';

type TranslateFn = (key: string, params?: Record<string, number | string>) => string;

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });

export function formatCustomerAppointmentSchedule({ start_date_time, end_date_time }: Appointment): { date: string; time?: string } {
	if (!start_date_time) return { date: '—' };
	const start = new Date(start_date_time);
	if (Number.isNaN(start.getTime())) return { date: '—' };

	const end = end_date_time ? new Date(end_date_time) : start;
	if (!(end >= start)) return { date: dateFormat.format(start), time: timeFormat.format(start) };

	const time = isSameDate(start, end) ? timeFormat.formatRange(start, end) : `${timeFormat.format(start)}–${timeFormat.format(end)}`;
	return {
		date: dateFormat.formatRange(start, end),
		time: time.replace(/ (?=[ap]m\b)/g, '\u00A0'),
	};
}

export function getCustomerAppointmentColumns(t: TranslateFn): TableColumn<Appointment>[] {
	return [
		{
			id: 'service',
			accessorKey: 'appt_desc',
			header: () => headerCell(t('pages.service')),
			cell: ({ row }) =>
				h('div', { class: 'space-y-0.5 whitespace-normal wrap-anywhere' }, [
					h('p', { class: 'font-medium text-default' }, row.original.appt_desc || t('pages.noDescription')),
					h('p', { class: 'text-xs text-muted' }, row.original.code),
				]),
			meta: { class: { th: 'w-1/2' } },
		},
		{
			id: 'date_time',
			accessorFn: (row) => (row.start_date_time ? new Date(row.start_date_time).getTime() : 0),
			header: ({ column }) => getSortableHeader(column, t('table.dateTime')),
			cell: ({ row }) => {
				const { date, time } = formatCustomerAppointmentSchedule(row.original);
				const { duration } = row.original;
				const children = [h('p', { class: 'text-sm font-medium leading-5 text-default' }, date)];
				if (time) children.push(h('p', { class: 'text-sm leading-5 text-muted' }, time));
				if (duration != null) {
					children.push(h('p', { class: 'text-xs text-muted' }, t('pages.durationMinutes', { n: duration })));
				}
				return h('div', { class: 'space-y-0.5 whitespace-normal tabular-nums' }, children);
			},
		},
		{
			accessorKey: 'status',
			header: ({ column }) => getSortableHeader(column, t('table.status'), 'right'),
			cell: ({ row }) => {
				const status = row.original.status;
				const color = getAppointmentStatusColor(status);
				const label = t('options.' + status.toLowerCase());
				return h(UBadge, { variant: 'subtle', color }, () => label);
			},
			meta: {
				class: {
					td: 'text-right',
				},
			},
		},
	];
}
