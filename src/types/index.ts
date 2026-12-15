export type Role = 'USER' | 'ADMIN';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  mobileNumber: string;
  maskedPan: string;
  panNumber?: string;
  isActive: boolean;
  createdAt: string;
}

export type IPOType = 'MAIN_BOARD' | 'SME';
export type IPOStatus = 'UPCOMING' | 'OPEN' | 'CLOSED' | 'ALLOTTED' | 'LISTED';

export interface IPOSubscription {
  id: number;
  offeredUnits?: number;
  appliedUnits?: number;
  subscriptionTimes: number | string;
  subscriptionType: { id?: number; code: 'BY_SHARE' | 'BY_APPLICATION' | string; displayName?: string };
  category: {
    id?: number;
    code: 'QIB' | 'HNI' | 'HNI_10_PLUS' | 'HNI_2_TO_10' | 'RETAIL' | 'EMPLOYEE' | 'SHAREHOLDER' | string;
    displayName?: string;
  };
}

export interface IPO {
  id: number;
  companyName: string;
  symbol: string;
  exchange?: string;
  minPrice: number;
  maxPrice: number;
  lotSize: number;
  issueSize: number | null;
  gmpPrice: number | null;
  gmpPercentage: number | null;
  listingPrice: number | null;
  listingPercentage: number | null;
  currentPrice: number | null;
  currentPercentage: number | null;
  currentPriceFetchedAt?: string | null;
  openDate: string;
  closeDate: string;
  allotmentDate: string | null;
  listingDate: string | null;
  leadManagers?: string | null;
  registrar?: string | null;
  registrarUrl?: string | null;
  isAllotmentDeclared: boolean;
  allotmentDeclaredAt: string | null;
  ipoType: { id?: number; code: IPOType; displayName: string };
  status: { id?: number; code: IPOStatus; displayName: string };
  subscriptions?: IPOSubscription[];
  subscriptionDetails?: IPOSubscription[];
  subscriptionOverview?: string;
  createdAt?: string;
  updatedAt?: string;
  // Backend Calculated Fields
  minInvestment?: number;
  estimatedListingPrice?: number | null;
  listingGainPrice?: number | null;
  listingGainPercentage?: number | null;
  currentGainFromIssuePrice?: number | null;
  currentGainFromIssuePercentage?: number | null;
  netReturnPerLot?: number | null;
  isProfit?: boolean;
}

export type AccountHolderType = 'OWN' | 'FAMILY_FRIEND' | 'THIRD_PARTY';

export interface DematAccount {
  id: number;
  userId: number;
  holderName: string;
  panNumber: string | null;
  mobileNumber: string | null;
  holderType: { code: AccountHolderType; displayName: string };
  createdAt: string;
  linkedApplicationsCount?: number;
  activeApplicationsCount?: number;
  isDeletionBlocked?: boolean;
  deletionBlockedReason?: string | null;
  linkedFundingSourcesCount?: number;
  fundingContext?: string;
}

export type BankCode = 'HDFC' | 'SBI' | 'ICICI' | 'AXIS' | 'KOTAK' | 'PNB' | 'BOB' | 'OTHER';
export type FundingMethodCode = 'UPI' | 'NETBANKING';
export type SourceTypeCode = 'EXISTING_INVESTOR' | 'OTHER_INVESTOR';

export interface FundingSource {
  id: number;
  userId: number;
  dematAccountId: number | null;
  dematAccount?: DematAccount;
  investorName: string;
  mobileNumber?: string | null;
  bank: { code: BankCode; displayName: string };
  fundingMethod: { code: FundingMethodCode; displayName: string };
  upiId: string | null;
  accountLastFour: string | null;
  displayLabel: string;
  sourceType: { code: SourceTypeCode; displayName: string };
  referenceCode?: string;
  createdAt?: string;
  linkedApplicationsCount?: number;
  activeApplicationsCount?: number;
  isDeletionBlocked?: boolean;
  deletionBlockedReason?: string | null;
}

export type ApplicationTypeCode = 'NORMAL' | 'THIRD_PARTY';
export type ApplicationCategoryCode = 'RETAIL' | 'SHNI' | 'BHNI' | 'SHAREHOLDER';
export type ApplicationStatusCode =
  | 'PENDING'
  | 'ALLOTMENT'
  | 'LISTED'
  | 'SETTLED'
  | 'CLOSED'
  | 'ALLOTTED'
  | 'PARTIALLY_ALLOTTED'
  | 'NOT_ALLOTTED';
export type RefundStatusCode = 'NOT_APPLICABLE' | 'PENDING' | 'RECEIVED';
export type SettlementStatusCode = 'NOT_REQUIRED' | 'PENDING' | 'SETTLED';

export interface ApplicationAllotmentCheck {
  id: number;
  applicationId: number;
  panNumber: string;
  applicantName: string | null;
  applicationNumber: string | null;
  sharesApplied: number;
  sharesAllotted: number;
  status:
    | 'ALLOTTED'
    | 'NOT_ALLOTTED'
    | 'NOT_AVAILABLE'
    | 'NOT_APPLIED'
    | 'NOT_FOUND'
    | 'NOT_DECLARED';
  source: string;
  checkedAt: string | null;
}

export interface Application {
  id: number;
  referenceNumber: string;
  ipoId: number;
  ipo: IPO;
  dematAccountId: number;
  dematAccount: DematAccount;
  fundingSourceId: number;
  fundingSource: FundingSource;
  lotsApplied: number;
  sharesApplied: number;
  appliedAmount: number;
  actualFundedAmount?: number;
  commissionRate: number;
  sharesAllotted: number;
  allottedAmount: number;
  refundAmount: number;
  salePrice: number | null;
  saleDate: string | null;
  grossRevenue?: number;
  grossProfit?: number;
  commissionAmount?: number;
  netProfit?: number;
  roiPercentage?: number;
  identifierType?: string;
  identifierValue?: string;
  panNumber?: string | null;
  allotmentCheck?: ApplicationAllotmentCheck | null;
  applicationType: { code: ApplicationTypeCode; displayName: string };
  category: { code: ApplicationCategoryCode; displayName: string };
  status: { code: ApplicationStatusCode; displayName: string };
  refundStatus?: { code: RefundStatusCode; displayName: string };
  settlementStatus: { code: SettlementStatusCode; displayName: string };
  createdAt: string;
  allotmentDate?: string;
  history?: {
    timestamp: string;
    title: string;
    description?: string;
  }[];
}

export interface DashboardSummary {
  totalApplications: number;
  statusCounts: {
    pending: number;
    allotted: number;
    partiallyAllotted: number;
    notAllotted: number;
  };
  totalAppliedAmount: number;
  totalActualFundedAmount: number;
  totalAllottedAmount: number;
  totalRefundAmount: number;
  totalRefundReceived: number;
  totalRefundPending: number;
  totalGrossRevenue: number;
  totalGrossProfit: number;
  totalCommissionEarned: number;
  totalNetProfit: number;
  overallRoiPercentage: number;
}
