import axios, { type AxiosError } from 'axios';
import type { User, IPO, DematAccount, FundingSource, Application } from '@/types';

// ============================================================================
// CENTRAL API CONFIGURATION
// Whenever backend URL or environment changes, only VITE_API_BASE_URL in .env
// needs to be changed. All services and endpoints consume this single origin.
// ============================================================================
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? '/api/v1' : 'http://localhost:5000/api/v1');

// Standard API response contracts matching backend ApiResponsePayload
export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message: string;
}

export interface ApiValidationErrorDetail {
  field: string;
  message: string;
}

export interface ApiError {
  code: string;
  message: string;
  details?: ApiValidationErrorDetail[];
  statusCode?: number;
}

// Request and response types for Auth endpoints
export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  panNumber: string;
  mobileNumber: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface UpdateProfilePayload {
  name: string;
  mobileNumber: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface RegisterResponseData {
  requiresVerification: boolean;
  email: string;
  expiresInMinutes: number;
  user: User;
  token?: string;
}

export interface VerifyEmailOtpPayload {
  email: string;
  otp: string;
}

export interface ResendEmailOtpPayload {
  email: string;
}

export interface ResendOtpResponseData {
  email: string;
  expiresInMinutes: number;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  newPassword: string;
}

export interface ResetPasswordResponseData {
  email: string;
  emailVerified: boolean;
}

export interface AuthResponseData {
  user: User;
  token: string;
}

// ============================================================================
// SESSION TOKEN MANAGEMENT (Persisted in localStorage; no refresh token)
// ============================================================================
export const AUTH_TOKEN_STORAGE_KEY = 'ipo_manager_auth_token';
export const AUTH_USER_STORAGE_KEY = 'ipo_manager_auth_user';

const readInitialToken = (): string | null => {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) : null;
  } catch {
    return null;
  }
};

let inMemoryToken: string | null = readInitialToken();
let onUnauthorizedCallback: (() => void) | null = null;

export const setAuthToken = (token: string | null) => {
  inMemoryToken = token;
  try {
    if (typeof window !== 'undefined') {
      if (token) {
        window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage access errors cleanly
  }
};

export const getAuthToken = (): string | null => {
  return inMemoryToken;
};

export const registerUnauthorizedHandler = (callback: (() => void) | null) => {
  onUnauthorizedCallback = callback;
};

// ============================================================================
// AXIOS INSTANCE
// ============================================================================
export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Request Interceptor: Attach JWT Token from memory if available
api.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Normalize data and error structures
api.interceptors.response.use(
  (response) => {
    // Backend standard sends { success: true, data: ..., message: ... }
    return response.data;
  },
  (error: AxiosError<any>) => {
    const statusCode = error.response?.status;
    let code = 'NETWORK_ERROR';
    let message = 'Unable to connect to the backend server. Please verify the API is running.';
    let details: ApiValidationErrorDetail[] | undefined = undefined;

    // Trigger auto-logout handler ONLY for protected authenticated requests whose token expired
    // NEVER trigger for public auth endpoints (e.g. /auth/login or /auth/register invalid credentials)
    const requestUrl = error.config?.url || '';
    const isPublicAuthRoute =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/register') ||
      requestUrl.includes('/auth/verify-email-otp') ||
      requestUrl.includes('/auth/resend-email-otp') ||
      requestUrl.includes('/auth/forgot-password') ||
      requestUrl.includes('/auth/reset-password');

    if (statusCode === 401 && !isPublicAuthRoute && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }

    if (error.response?.data) {
      const resData = error.response.data;
      if (resData.error && typeof resData.error === 'object') {
        code = resData.error.code || (statusCode ? `HTTP_${statusCode}` : 'API_ERROR');
        message = resData.error.message || 'An unexpected error occurred';
        if (Array.isArray(resData.error.details)) {
          details = resData.error.details;
        }
      } else if (typeof resData.message === 'string') {
        code = resData.code || (statusCode ? `HTTP_${statusCode}` : 'API_ERROR');
        message = resData.message;
      } else if (typeof resData === 'string') {
        code = `HTTP_${statusCode || 500}`;
        message = resData;
      }
    } else if (error.code === 'ECONNABORTED') {
      code = 'TIMEOUT_ERROR';
      message = 'Request timed out. The server took too long to respond.';
    } else if (error.message === 'Network Error') {
      code = 'NETWORK_ERROR';
      message = `Unable to connect to backend server at ${API_BASE_URL}. Ensure server is running and accessible.`;
    } else if (error.message) {
      message = error.message;
    }

    const apiError: ApiError = {
      code,
      message,
      details,
      statusCode,
    };

    return Promise.reject(apiError);
  }
);

// ============================================================================
// CENTRAL API SERVICE REGISTRY
// All HTTP endpoints are defined here so no component needs to hardcode routes.
// ============================================================================
export const authApi = {
  /**
   * Register a new user account
   * POST /api/v1/auth/register
   */
  register: (payload: RegisterPayload): Promise<ApiResponse<RegisterResponseData>> => {
    return api.post('/auth/register', payload) as unknown as Promise<ApiResponse<RegisterResponseData>>;
  },

  /**
   * Verify 6-digit registration OTP and activate account
   * POST /api/v1/auth/verify-email-otp
   */
  verifyEmailOtp: (payload: VerifyEmailOtpPayload): Promise<ApiResponse<AuthResponseData>> => {
    return api.post('/auth/verify-email-otp', payload) as unknown as Promise<ApiResponse<AuthResponseData>>;
  },

  /**
   * Resend 6-digit email verification OTP
   * POST /api/v1/auth/resend-email-otp
   */
  resendEmailOtp: (payload: ResendEmailOtpPayload): Promise<ApiResponse<ResendOtpResponseData>> => {
    return api.post('/auth/resend-email-otp', payload) as unknown as Promise<ApiResponse<ResendOtpResponseData>>;
  },

  /**
   * Request a 6-digit password reset OTP email
   * POST /api/v1/auth/forgot-password
   */
  forgotPassword: (payload: ForgotPasswordPayload): Promise<ApiResponse<ResendOtpResponseData>> => {
    return api.post('/auth/forgot-password', payload) as unknown as Promise<ApiResponse<ResendOtpResponseData>>;
  },

  /**
   * Verify OTP and set a new account password
   * POST /api/v1/auth/reset-password
   */
  resetPassword: (payload: ResetPasswordPayload): Promise<ApiResponse<ResetPasswordResponseData>> => {
    return api.post('/auth/reset-password', payload) as unknown as Promise<ApiResponse<ResetPasswordResponseData>>;
  },

  /**
   * Authenticate an existing user
   * POST /api/v1/auth/login
   */
  login: (payload: LoginPayload): Promise<ApiResponse<AuthResponseData>> => {
    return api.post('/auth/login', payload) as unknown as Promise<ApiResponse<AuthResponseData>>;
  },

  /**
   * Fetch currently authenticated user profile
   * GET /api/v1/auth/me
   */
  getMe: (): Promise<ApiResponse<User>> => {
    return api.get('/auth/me') as unknown as Promise<ApiResponse<User>>;
  },

  /**
   * Update profile details (name, mobile)
   * PUT /api/v1/auth/profile
   */
  updateProfile: (payload: UpdateProfilePayload): Promise<ApiResponse<User>> => {
    return api.put('/auth/profile', payload) as unknown as Promise<ApiResponse<User>>;
  },

  /**
   * Change user password
   * PUT /api/v1/auth/change-password
   */
  changePassword: (payload: ChangePasswordPayload): Promise<ApiResponse<null>> => {
    return api.put('/auth/change-password', payload) as unknown as Promise<ApiResponse<null>>;
  },
};

// ============================================================================
// IPO API SERVICE
// ============================================================================
export interface IpoQueryParams {
  status?: string;
  ipoType?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface IpoListResponseData {
  ipos: IPO[];
  total: number;
  page: number;
  totalPages: number;
}

export interface IpoCurrentPriceData {
  id: number;
  currentPrice: number | null;
  currentPercentage: number | null;
  currentPriceFetchedAt: string | null;
  currentGainFromIssuePrice: number | null;
  currentGainFromIssuePercentage: number | null;
  netReturnPerLot: number | null;
  isProfit: boolean;
}

export const ipoApi = {
  /**
   * Fetch paginated list of IPOs with filters and summary stats
   * GET /api/v1/ipos
   */
  getIpos: (params?: IpoQueryParams): Promise<ApiResponse<IpoListResponseData>> => {
    const query: Record<string, any> = {};
    if (params?.status && params.status !== 'ALL') query.status = params.status;
    if (params?.ipoType && params.ipoType !== 'ALL') query.ipoType = params.ipoType;
    if (params?.search && params.search.trim()) query.search = params.search.trim();
    if (params?.page) query.page = params.page;
    if (params?.limit) query.limit = params.limit;

    return api.get('/ipos', { params: query }) as unknown as Promise<ApiResponse<IpoListResponseData>>;
  },

  /**
   * Fetch full details for a single IPO by ID
   * GET /api/v1/ipos/:id
   */
  getIpoById: (id: number): Promise<ApiResponse<IPO>> => {
    return api.get(`/ipos/${id}`) as unknown as Promise<ApiResponse<IPO>>;
  },

  /**
   * Fetch/refresh on-demand current market price for a single IPO
   * GET /api/v1/ipos/:id/current-price
   */
  getIpoCurrentPrice: (id: number): Promise<ApiResponse<IpoCurrentPriceData>> => {
    return api.get(`/ipos/${id}/current-price`, {
      timeout: 35000,
    }) as unknown as Promise<ApiResponse<IpoCurrentPriceData>>;
  },

  /**
   * Fetch/refresh on-demand current market prices for requested paginated IPO IDs
   * POST /api/v1/ipos/current-prices
   */
  getBatchIpoCurrentPrices: (
    ipoIds: number[],
  ): Promise<ApiResponse<{ items: IpoCurrentPriceData[] }>> => {
    return api.post(
      '/ipos/current-prices',
      { ipoIds },
      { timeout: 45000 },
    ) as unknown as Promise<ApiResponse<{ items: IpoCurrentPriceData[] }>>;
  },
};

// ============================================================================
// CONFIGURATION API SERVICE
// ============================================================================
export interface ConfigurationItem {
  id: number;
  referenceCode: string;
  value: string;
  description: string | null;
  isActive: boolean;
}

export interface RegistrarPortalItem {
  code: string;
  name: string;
  url: string | null;
  description?: string;
}

export const configurationApi = {
  getRegistrars: (): Promise<ApiResponse<RegistrarPortalItem[]>> => {
    return api.get('/configurations/registrars') as unknown as Promise<ApiResponse<RegistrarPortalItem[]>>;
  },
  getByReferenceCode: (code: string): Promise<ApiResponse<ConfigurationItem>> => {
    return api.get(`/configurations/${code}`) as unknown as Promise<ApiResponse<ConfigurationItem>>;
  },
};

// ============================================================================
// LOOKUP API SERVICE
// ============================================================================
export interface LookupDetailItem {
  id: number;
  code: string;
  displayName: string;
  sortOrder: number;
}

export const lookupApi = {
  getDetailsByCategory: (categoryCode: string): Promise<ApiResponse<LookupDetailItem[]>> => {
    return api.get(`/lookups/${categoryCode}/details`) as unknown as Promise<ApiResponse<LookupDetailItem[]>>;
  },
};

// ============================================================================
// DEMAT ACCOUNT API SERVICE
// All calculations (counts, active status, deletion blocks) performed on Backend
// ============================================================================
export interface LinkedApplicationItem {
  id: number;
  referenceNumber: string;
  ipoId: number;
  ipoName: string;
  dematHolderName?: string;
  fundingSource: string;
  category: string;
  lots: number;
  sharesApplied: number;
  sharesAllotted: number;
  applicationStatus?: string;
  applicationStatusCode?: string;
  allotmentStatus: string;
  allotmentStatusCode: string;
  ipoStatus: string;
  ipoStatusCode: string;
  createdAt: string;
}

export interface DematAccountDetailData extends DematAccount {
  linkedApplicationsCount: number;
  activeApplicationsCount: number;
  linkedFundingSourcesCount?: number;
  isDeletionBlocked: boolean;
  deletionBlockedReason: string | null;
  linkedApplications: LinkedApplicationItem[];
}

export interface CreateDematAccountPayload {
  holderTypeCode: 'FAMILY_FRIEND' | 'THIRD_PARTY' | 'OWN';
  holderName: string;
  panNumber?: string | null;
  mobileNumber: string;
}

export interface UpdateDematAccountPayload {
  holderTypeCode?: 'FAMILY_FRIEND' | 'THIRD_PARTY';
  holderName?: string;
  panNumber?: string | null;
  mobileNumber?: string;
}

export const dematAccountApi = {
  getDematAccounts: (params?: { holderType?: string }): Promise<ApiResponse<DematAccount[]>> => {
    return api.get('/demat-accounts', { params }) as unknown as Promise<ApiResponse<DematAccount[]>>;
  },
  getDematAccountById: (id: number): Promise<ApiResponse<DematAccountDetailData>> => {
    return api.get(`/demat-accounts/${id}`) as unknown as Promise<ApiResponse<DematAccountDetailData>>;
  },
  createDematAccount: (payload: CreateDematAccountPayload): Promise<ApiResponse<DematAccount>> => {
    return api.post('/demat-accounts', payload) as unknown as Promise<ApiResponse<DematAccount>>;
  },
  updateDematAccount: (id: number, payload: UpdateDematAccountPayload): Promise<ApiResponse<DematAccount>> => {
    return api.patch(`/demat-accounts/${id}`, payload) as unknown as Promise<ApiResponse<DematAccount>>;
  },
  deleteDematAccount: (id: number, force = false): Promise<ApiResponse<null>> => {
    return api.delete(`/demat-accounts/${id}`, {
      params: force ? { force: true } : undefined,
    }) as unknown as Promise<ApiResponse<null>>;
  },
};

// ============================================================================
// FUNDING SOURCE API SERVICE
// All calculations (counts, active status, deletion blocks) performed on Backend
// ============================================================================
export interface FundingSourceDetailData extends FundingSource {
  linkedApplicationsCount: number;
  activeApplicationsCount: number;
  isDeletionBlocked: boolean;
  deletionBlockedReason: string | null;
  linkedApplications: LinkedApplicationItem[];
}

export interface CreateFundingSourcePayload {
  sourceTypeCode: 'EXISTING_INVESTOR' | 'OTHER_INVESTOR';
  dematAccountId?: number | null;
  investorName?: string;
  mobileNumber?: string | null;
  bankCode: string;
  fundingMethodCode: 'UPI' | 'NETBANKING';
  upiId?: string | null;
  accountLastFour?: string | null;
}

export interface UpdateFundingSourcePayload {
  bankCode?: string;
  fundingMethodCode?: 'UPI' | 'NETBANKING';
  upiId?: string | null;
  accountLastFour?: string | null;
  investorName?: string;
  mobileNumber?: string | null;
  dematAccountId?: number | null;
}

export interface FundingSourceQueryParams {
  sourceType?: string;
  bank?: string;
  fundingMethod?: string;
}

export const fundingSourceApi = {
  getFundingSources: (params?: FundingSourceQueryParams): Promise<ApiResponse<FundingSource[]>> => {
    return api.get('/funding-sources', { params }) as unknown as Promise<ApiResponse<FundingSource[]>>;
  },
  getFundingSourceById: (id: number): Promise<ApiResponse<FundingSourceDetailData>> => {
    return api.get(`/funding-sources/${id}`) as unknown as Promise<ApiResponse<FundingSourceDetailData>>;
  },
  createFundingSource: (payload: CreateFundingSourcePayload): Promise<ApiResponse<FundingSource>> => {
    return api.post('/funding-sources', payload) as unknown as Promise<ApiResponse<FundingSource>>;
  },
  updateFundingSource: (id: number, payload: UpdateFundingSourcePayload): Promise<ApiResponse<FundingSource>> => {
    return api.put(`/funding-sources/${id}`, payload) as unknown as Promise<ApiResponse<FundingSource>>;
  },
  deleteFundingSource: (id: number): Promise<ApiResponse<null>> => {
    return api.delete(`/funding-sources/${id}`) as unknown as Promise<ApiResponse<null>>;
  },
};

// ============================================================================
// APPLICATION API SERVICE
// ============================================================================
export interface ApplicationQueryParams {
  ipoId?: number;
  status?: string;
  category?: string;
  dematAccountId?: number;
  fundingSourceId?: number;
  page?: number;
  limit?: number;
}

export interface ApplicationListResponseData {
  applications: Application[];
  total: number;
  page: number;
  totalPages: number;
}

export interface SettleApplicationPayload {
  salePrice: number;
  saleDate: string;
}

export interface FormInitDematAccount {
  id: number;
  holderName: string;
  panNumber: string | null;
  holderType?: {
    id?: number;
    code: string;
    displayName: string;
  };
}

export interface FormInitFundingSource {
  id: number;
  displayLabel: string;
  investorName: string;
  dematAccountId: number | null;
  bank?: {
    code: string;
    displayName: string;
  };
  fundingMethod?: {
    code: string;
    displayName: string;
  };
}

export interface FormInitCategory {
  id: number;
  code: string;
  displayName: string;
}

export interface FormInitIpo {
  id: number;
  companyName: string;
  symbol: string;
  minPrice: number;
  maxPrice: number;
  lotSize: number;
  minInvestment: number;
  openDate?: string | null;
  closeDate?: string | null;
  status: {
    code: string;
    displayName: string;
  };
}

export interface FormInitData {
  dematAccounts: FormInitDematAccount[];
  fundingSources: FormInitFundingSource[];
  categories: FormInitCategory[];
  ipos?: FormInitIpo[];
}

export interface CreateApplicationPayload {
  ipoId: number;
  dematAccountId: number;
  fundingSourceId: number;
  applicationTypeCode: 'NORMAL' | 'THIRD_PARTY';
  categoryCode: 'RETAIL' | 'SHNI' | 'BHNI' | 'SHAREHOLDER';
  lotsApplied: number;
  actualFundedAmount?: number;
  commissionRate?: number;
  panNumber?: string | null;
  identifierType?: string;
  identifierValue?: string;
}

export interface BulkCreateApplicationItem {
  dematAccountId: number;
  lotsApplied?: number;
  categoryCode?: 'RETAIL' | 'SHNI' | 'BHNI' | 'SHAREHOLDER';
  commissionRate?: number;
  identifierType?: string;
  identifierValue?: string;
}

export interface BulkCreateApplicationPayload {
  ipoId: number;
  fundingSourceId: number;
  applicationTypeCode?: 'NORMAL' | 'THIRD_PARTY';
  defaultCategoryCode?: 'RETAIL' | 'SHNI' | 'BHNI' | 'SHAREHOLDER';
  defaultLotsApplied?: number;
  defaultCommissionRate?: number;
  applications: BulkCreateApplicationItem[];
}

export interface RecordAllotmentPayload {
  statusCode?: 'ALLOTMENT' | 'ALLOTTED' | 'PARTIALLY_ALLOTTED' | 'NOT_ALLOTTED';
  sharesAllotted?: number;
}

export const applicationApi = {
  getFormInitData: (): Promise<ApiResponse<FormInitData>> => {
    return api.get('/applications/form-init') as unknown as Promise<ApiResponse<FormInitData>>;
  },
  getApplications: (params?: ApplicationQueryParams): Promise<ApiResponse<ApplicationListResponseData>> => {
    return api.get('/applications', { params }) as unknown as Promise<ApiResponse<ApplicationListResponseData>>;
  },
  getApplicationById: (id: number): Promise<ApiResponse<Application>> => {
    return api.get(`/applications/${id}`) as unknown as Promise<ApiResponse<Application>>;
  },
  createApplication: (payload: CreateApplicationPayload): Promise<ApiResponse<Application>> => {
    return api.post('/applications', payload) as unknown as Promise<ApiResponse<Application>>;
  },
  bulkCreateApplications: (payload: BulkCreateApplicationPayload): Promise<ApiResponse<any>> => {
    return api.post('/applications/bulk', payload) as unknown as Promise<ApiResponse<any>>;
  },
  recordAllotment: (id: number, payload: RecordAllotmentPayload): Promise<ApiResponse<Application>> => {
    return api.post(`/applications/${id}/allotment`, payload) as unknown as Promise<ApiResponse<Application>>;
  },
  settleApplication: (id: number, payload: SettleApplicationPayload): Promise<ApiResponse<any>> => {
    return api.post(`/applications/${id}/settle`, payload) as unknown as Promise<ApiResponse<any>>;
  },
  recordSale: (id: number, payload: SettleApplicationPayload): Promise<ApiResponse<any>> => {
    return api.post(`/applications/${id}/sale`, payload) as unknown as Promise<ApiResponse<any>>;
  },
  closeApplication: (id: number): Promise<ApiResponse<Application>> => {
    return api.post(`/applications/${id}/close`) as unknown as Promise<ApiResponse<Application>>;
  },
  deleteApplication: (id: number): Promise<ApiResponse<null>> => {
    return api.delete(`/applications/${id}`) as unknown as Promise<ApiResponse<null>>;
  },
};

export interface AllotmentCheckResult {
  applicationId?: number | null;
  ipoId: number;
  ipoName: string;
  pan: string;
  registrar: string | null;
  registrarUrl?: string | null;
  isAllotmentDeclared: boolean;
  status:
    | 'ALLOTTED'
    | 'NOT_ALLOTTED'
    | 'NOT_AVAILABLE'
    | 'NOT_DECLARED'
    | 'NOT_APPLIED'
    | 'NOT_FOUND'
    | 'ERROR';
  sharesApplied: number;
  sharesAllotted: number;
  applicantName?: string | null;
  applicationNumber?: string | null;
  dpidClientId?: string | null;
  source: string;
  checkedAt: string;
  message: string;
}

export const allotmentApi = {
  checkApplicationAllotment: (
    applicationNumber: string | number,
    force = false,
  ): Promise<ApiResponse<AllotmentCheckResult>> => {
    return api.post(
      '/allotment/check-application',
      { applicationNumber, force },
      { timeout: 35000 },
    ) as unknown as Promise<ApiResponse<AllotmentCheckResult>>;
  },
  checkPanAllotment: (
    ipoId: number,
    pan: string,
    force = false,
  ): Promise<ApiResponse<AllotmentCheckResult>> => {
    return api.post(
      '/allotment/check',
      { ipoId, pan, force },
      { timeout: 35000 },
    ) as unknown as Promise<ApiResponse<AllotmentCheckResult>>;
  },
};

export interface DashboardSparklinePoint {
  label: string;
  profit: number;
  cumulativeProfit: number;
}

export interface DashboardNetProfitData {
  netRealizedProfit: number;
  roiPercentage: number;
  realizedAllottedCapital: number;
  totalAllottedCapital: number;
  realizedCount: number;
  startLabel: string | null;
  endLabel: string | null;
  sparkline: DashboardSparklinePoint[];
}

export interface DashboardCapitalAllocationData {
  totalApplications: number;
  appliedCapital: number;
  actualFunded: number;
  fundedPercentage: number;
  allottedCapital: number;
  totalRefunds: number;
  refundReceived: number;
  refundPending: number;
}

export interface DashboardReturnWaterfallData {
  grossRevenue: number;
  grossProfit: number;
  commissions: number;
  netProfit: number;
  soldCount: number;
}

export interface DashboardApplicationStatusData {
  totalApplications: number;
  pending: number;
  allotted: number;
  partiallyAllotted: number;
  notAllotted: number;
}

export interface DashboardIpoBreakdownItem {
  ipoId: number;
  companyName: string;
  symbol: string | null;
  minPrice: number;
  maxPrice: number;
  totalApplications: number;
  sharesApplied: number;
  appliedAmount: number;
  sharesAllotted: number;
  allottedAmount: number;
  refundAmount: number;
  grossRevenue: number;
  grossProfit: number;
  commissionEarned: number;
  netProfit: number;
  roiPercentage: number;
}

export interface DashboardDematBreakdownItem {
  dematAccountId: number;
  holderName: string;
  holderType: string;
  panNumber: string | null;
  totalApplications: number;
  sharesApplied: number;
  appliedAmount: number;
  sharesAllotted: number;
  allottedAmount: number;
  refundAmount: number;
  grossRevenue: number;
  grossProfit: number;
  commissionEarned: number;
  netProfit: number;
  roiPercentage: number;
}

export interface DashboardRecentApplicationItem {
  id: number;
  referenceNumber: string;
  ipoId: number;
  ipoName: string;
  holderName: string;
  appliedAmount: number;
  sharesApplied: number;
  sharesAllotted: number;
  refundAmount: number;
  statusCode: string;
  statusDisplayName: string;
  displayStatus: 'Allotted' | 'Partially allotted' | 'Not allotted' | 'Pending' | 'Settled' | 'Closed';
  nextStep: string;
  nextStepAction: 'VIEW_IPO' | 'CHECK_ALLOTMENT' | 'RECORD_SALE' | 'SETTLE' | 'NONE';
}

export const dashboardApi = {
  getNetProfit: (): Promise<ApiResponse<DashboardNetProfitData>> => {
    return api.get('/dashboard/net-profit') as unknown as Promise<ApiResponse<DashboardNetProfitData>>;
  },
  getCapitalAllocation: (): Promise<ApiResponse<DashboardCapitalAllocationData>> => {
    return api.get('/dashboard/capital-allocation') as unknown as Promise<ApiResponse<DashboardCapitalAllocationData>>;
  },
  getReturnWaterfall: (): Promise<ApiResponse<DashboardReturnWaterfallData>> => {
    return api.get('/dashboard/return-waterfall') as unknown as Promise<ApiResponse<DashboardReturnWaterfallData>>;
  },
  getApplicationStatus: (): Promise<ApiResponse<DashboardApplicationStatusData>> => {
    return api.get('/dashboard/application-status') as unknown as Promise<ApiResponse<DashboardApplicationStatusData>>;
  },
  getBreakdownByIpo: (): Promise<ApiResponse<DashboardIpoBreakdownItem[]>> => {
    return api.get('/dashboard/by-ipo') as unknown as Promise<ApiResponse<DashboardIpoBreakdownItem[]>>;
  },
  getBreakdownByDemat: (): Promise<ApiResponse<DashboardDematBreakdownItem[]>> => {
    return api.get('/dashboard/by-demat') as unknown as Promise<ApiResponse<DashboardDematBreakdownItem[]>>;
  },
  getRecentApplications: (limit = 5): Promise<ApiResponse<DashboardRecentApplicationItem[]>> => {
    return api.get('/dashboard/recent-applications', {
      params: { limit },
    }) as unknown as Promise<ApiResponse<DashboardRecentApplicationItem[]>>;
  },
};


