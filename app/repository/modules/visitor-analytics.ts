import HttpFactory from '~/repository/factory';
import MerchantRoutes from '~/repository/routes.client';
import type { VisitorDateRange, VisitorReport } from '~/utils/visitor-analytics';

export default class VisitorAnalyticsModule extends HttpFactory {
	getReport(query?: VisitorDateRange): Promise<VisitorReport> {
		return this.call<VisitorReport>({ method: 'GET', url: MerchantRoutes.VisitorAnalytics.Report(), query });
	}
}
