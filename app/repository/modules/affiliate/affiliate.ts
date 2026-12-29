import HttpFactory from '~/repository/factory';
import MerchantRoutes from '~/repository/routes.client';
import type { BaseODataReq } from '~/repository/base/base.req';
import type { CreateAffiliateReq } from './request/create-affiliate.req';
import type { CreateAffiliateTierReq } from './request/create-tier.req';
import type { PatchAffiliateTierReq } from './request/patch-tier.req';
import type { DeleteAffiliateTierReq } from './request/delete-tier.req';
import type { EventAffiliateAssignmentReq, EventAffiliateReportReq } from './request/event-affiliate.req';
import type { EventAffiliateAssignment, EventAffiliateReport } from './response/event-affiliate.resp';
import type { CommissionOptionsQuery, CommissionReportQuery, StatementFilters } from './request/commission-report.req';
import type { CommissionOptionsResponse, CommissionReportResponse, StatementDelivery, StatementPreview, StatementRecipient, StatementRecord } from './response/commission-report.resp';
import type {
	GetAffiliateResponse,
	GetAffiliatesResponse,
	GetAffiliateTierResponse,
	GetAffiliateTiersResponse,
	GetAffiliateReportResponse,
	DeleteTierResponse,
} from './response/affiliate.resp';

class AffiliateModule extends HttpFactory {
	private readonly RESOURCE = MerchantRoutes.Affiliates;

	async getMany(query: BaseODataReq): Promise<GetAffiliatesResponse> {
		return await this.call<GetAffiliatesResponse>({
			method: 'GET',
			url: this.RESOURCE.Many(),
			query,
		});
	}

	async getBySlug(slug: string): Promise<GetAffiliateResponse> {
		return await this.call<GetAffiliateResponse>({
			method: 'GET',
			url: this.RESOURCE.BySlug(slug),
		});
	}

	async getById(id: string): Promise<GetAffiliateResponse> {
		return await this.call<GetAffiliateResponse>({
			method: 'GET',
			url: this.RESOURCE.Single(id),
		});
	}

	async create(body: CreateAffiliateReq): Promise<GetAffiliateResponse> {
		return await this.call<GetAffiliateResponse>({
			method: 'POST',
			url: this.RESOURCE.Create(),
			body,
		});
	}

	async getCustomerOptions(search: string) {
		return await this.call<{ customers: { customer_no: string; name: string }[] }>({
			method: 'GET',
			url: this.RESOURCE.CustomerOptions(),
			query: { search },
		});
	}

	async getTiers(): Promise<GetAffiliateTiersResponse> {
		return await this.call<GetAffiliateTiersResponse>({
			method: 'GET',
			url: this.RESOURCE.Tiers(),
		});
	}

	async createTier(body: CreateAffiliateTierReq): Promise<GetAffiliateTierResponse> {
		return await this.call<GetAffiliateTierResponse>({
			method: 'POST',
			url: this.RESOURCE.TierCreate(),
			body,
		});
	}

	async updateTier(id: number, body: PatchAffiliateTierReq): Promise<GetAffiliateTierResponse> {
		return await this.call<GetAffiliateTierResponse>({
			method: 'PATCH',
			url: this.RESOURCE.TierUpdate(id),
			body,
		});
	}

	async deleteTier(id: number, body?: DeleteAffiliateTierReq): Promise<DeleteTierResponse> {
		return await this.call<DeleteTierResponse>({
			method: 'DELETE',
			url: this.RESOURCE.TierDelete(id),
			body: body ?? {},
		});
	}

	async getMyReport(query?: { user?: { id: string } }): Promise<GetAffiliateReportResponse> {
		return await this.call<GetAffiliateReportResponse>({
			method: 'GET',
			url: this.RESOURCE.MyReport(),
			query,
		});
	}

	getEventAssignments(id: string) {
		return this.call<{ affiliates: EventAffiliateAssignment[] }>({ method: 'GET', url: this.RESOURCE.EventAssignments(id) });
	}

	saveEventAssignment(id: string, affiliateId: string, body: EventAffiliateAssignmentReq) {
		return this.call<EventAffiliateAssignment>({ method: 'PUT', url: this.RESOURCE.EventAssignment(id, affiliateId), body });
	}

	getEventReport(id: string, query: EventAffiliateReportReq) {
		return this.call<EventAffiliateReport>({ method: 'GET', url: this.RESOURCE.EventReport(id), query });
	}

	getCommissionReport(query: CommissionReportQuery) {
		return this.call<CommissionReportResponse>({ method: 'GET', url: this.RESOURCE.CommissionReport(), query });
	}

	getCommissionOptions(query: CommissionOptionsQuery) {
		return this.call<CommissionOptionsResponse>({ method: 'GET', url: this.RESOURCE.CommissionOptions(), query });
	}

	getStatementRecipient(id: string) {
		return this.call<StatementRecipient>({ method: 'GET', url: this.RESOURCE.StatementRecipient(id) });
	}

	challengeStatementRecipient(id: string) {
		return this.call<unknown>({ method: 'POST', url: this.RESOURCE.StatementChallenge(id), body: {}, fetchOptions: { retry: 0 } });
	}

	verifyStatementRecipient(id: string, code: string) {
		return this.call<StatementRecipient>({ method: 'POST', url: this.RESOURCE.StatementVerify(id), body: { code }, fetchOptions: { retry: 0 } });
	}

	previewStatement(id: string, body: StatementFilters) {
		return this.call<StatementPreview>({ method: 'POST', url: this.RESOURCE.StatementPreview(id), body, fetchOptions: { retry: 0 } });
	}

	sendStatement(id: string, statementId: string) {
		return this.call<StatementDelivery>({ method: 'POST', url: this.RESOURCE.StatementSend(id, statementId), body: {}, fetchOptions: { retry: 0 } });
	}

	getStatements(id: string) {
		return this.call<{ statements: StatementRecord[] }>({ method: 'GET', url: this.RESOURCE.Statements(id) });
	}
}

export default AffiliateModule;
