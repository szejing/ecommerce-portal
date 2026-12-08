export interface VisitorCounts {
	visitors: number;
	new_visitors: number;
	returning_visitors: number;
	visits: number;
}

export interface VisitorDailyCounts extends VisitorCounts {
	date: string;
}

export type VisitorTrafficSource = 'search' | 'social' | 'email' | 'paid' | 'referral' | 'wemotoo' | 'yeppi' | 'direct' | 'other';

export interface VisitorDateRange {
	start_date: string;
	end_date: string;
}

export interface VisitorReport extends VisitorDateRange {
	timezone: string;
	tracking_started_on: string | null;
	earliest_available_date: string | null;
	latest_available_date: string;
	retention_start_date: string;
	totals: VisitorCounts;
	daily: VisitorDailyCounts[];
	sources: { source: VisitorTrafficSource; visits: number }[];
}

export function visitorDailyCsv(days: readonly VisitorDailyCounts[]): string {
	const headers = ['date', 'visitors', 'new_visitors', 'returning_visitors', 'visits'] as const;
	const rows = days.map((day) => headers.map((key) => day[key]).join(','));
	return [headers.join(','), ...rows, ''].join('\r\n');
}
