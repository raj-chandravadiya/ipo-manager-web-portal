import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  IPO,
  DematAccount,
  FundingSource,
  Application,
  DashboardSummary,
  ApplicationStatusCode,
  AccountHolderType,
  ApplicationTypeCode,
  ApplicationCategoryCode,
} from '@/types';
import {
  mockIPOs,
  mockDematAccounts,
  mockFundingSources,
  mockApplications,
  mockDashboardSummary,
} from '@/services/mockData';
import { ipoApi, dematAccountApi, fundingSourceApi, applicationApi } from '@/services/api';

interface DataContextType {
  ipos: IPO[];
  refreshIpos: () => Promise<void>;
  dematAccounts: DematAccount[];
  refreshDematAccounts: () => Promise<void>;
  fundingSources: FundingSource[];
  refreshFundingSources: () => Promise<void>;
  applications: Application[];
  refreshApplications: () => Promise<void>;
  summary: DashboardSummary;
  addDematAccount: (data: {
    holderTypeCode: AccountHolderType;
    holderName: string;
    panNumber: string | null;
    mobileNumber: string | null;
  }) => Promise<{ success: boolean; data?: DematAccount; error?: string }>;
  updateDematAccount: (
    id: number,
    data: { holderName?: string; panNumber?: string | null; mobileNumber?: string | null }
  ) => Promise<{ success: boolean; error?: string }>;
  deleteDematAccount: (id: number) => Promise<{ success: boolean; error?: string }>;
  addFundingSource: (data: {
    sourceTypeCode: 'EXISTING_INVESTOR' | 'OTHER_INVESTOR';
    dematAccountId?: number | null;
    investorName: string;
    mobileNumber?: string | null;
    bankCode: string;
    fundingMethodCode: 'UPI' | 'NETBANKING';
    upiId?: string | null;
    accountLastFour?: string | null;
  }) => Promise<{ success: boolean; data?: FundingSource; error?: string }>;
  updateFundingSource: (
    id: number,
    data: {
      bankCode?: string;
      fundingMethodCode?: 'UPI' | 'NETBANKING';
      upiId?: string | null;
      accountLastFour?: string | null;
    }
  ) => Promise<{ success: boolean; error?: string }>;
  deleteFundingSource: (id: number) => Promise<{ success: boolean; error?: string }>;
  createApplication: (data: {
    ipoId: number;
    dematAccountId: number;
    fundingSourceId: number;
    applicationTypeCode: ApplicationTypeCode;
    categoryCode: ApplicationCategoryCode;
    lotsApplied: number;
    actualFundedAmount?: number;
    commissionRate?: number;
    panNumber?: string | null;
    identifierType?: string;
    identifierValue?: string;
  }) => Promise<{ success: boolean; data?: Application; error?: string }>;
  createBulkApplications: (data: {
    ipoId: number;
    fundingSourceId?: number;
    applicationTypeCode?: ApplicationTypeCode;
    defaultCategoryCode?: ApplicationCategoryCode;
    defaultLotsApplied?: number;
    defaultCommissionRate?: number;
    applications: Array<{
      dematAccountId: number;
      fundingSourceId?: number;
      lotsApplied?: number;
      categoryCode?: ApplicationCategoryCode;
      commissionRate?: number;
      identifierType?: string;
      identifierValue?: string;
    }>;
  }) => Promise<{ success: boolean; count?: number; error?: string }>;
  recordAllotment: (
    applicationId: number,
    statusCode: ApplicationStatusCode,
    sharesAllotted?: number
  ) => Promise<{ success: boolean; error?: string }>;
  batchRecordAllotment: (
    ipoId: number,
    items: Array<{ applicationId: number; statusCode: ApplicationStatusCode; sharesAllotted?: number }>
  ) => Promise<{ success: boolean; error?: string }>;
  recordRefund: (applicationId: number, refundAmount?: number) => Promise<{ success: boolean; error?: string }>;
  recordSale: (
    applicationId: number,
    salePrice: number,
    saleDate: string
  ) => Promise<{ success: boolean; error?: string }>;
  settleApplication: (
    applicationId: number,
    data: { salePrice: number; saleDate: string }
  ) => Promise<{ success: boolean; error?: string }>;
  closeApplication: (applicationId: number) => Promise<{ success: boolean; error?: string }>;
  updateSettlement: (
    applicationId: number,
    settlementStatusCode: 'NOT_REQUIRED' | 'PENDING' | 'SETTLED'
  ) => Promise<{ success: boolean; error?: string }>;
  updateIpoAllotmentStatus: (ipoId: number, isDeclared: boolean) => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Pure in-memory datasets - zero localStorage, cookies, or browser persistence
  const [ipos, setIpos] = useState<IPO[]>(mockIPOs);
  const [dematAccounts, setDematAccounts] = useState<DematAccount[]>(mockDematAccounts);
  const [fundingSources, setFundingSources] = useState<FundingSource[]>(mockFundingSources);
  const [applications, setApplications] = useState<Application[]>(mockApplications);

  const refreshIpos = React.useCallback(async () => {
    try {
      const response = await ipoApi.getIpos({ limit: 100 });
      if (response && response.success && response.data?.ipos) {
        const normalized = response.data.ipos.map((ipo) => ({
          ...ipo,
          subscriptions: ipo.subscriptions || ipo.subscriptionDetails || [],
        }));
        setIpos(normalized);
      }
    } catch (err) {
      console.warn('Could not fetch live IPOs from backend, using fallback data:', err);
    }
  }, []);

  const refreshDematAccounts = React.useCallback(async () => {
    try {
      const response = await dematAccountApi.getDematAccounts();
      if (response && response.success && response.data) {
        setDematAccounts(response.data);
      }
    } catch (err) {
      console.warn('Could not fetch live demat accounts from backend, using fallback data:', err);
    }
  }, []);

  const refreshFundingSources = React.useCallback(async () => {
    try {
      const response = await fundingSourceApi.getFundingSources();
      if (response && response.success && response.data) {
        setFundingSources(response.data);
      }
    } catch (err) {
      console.warn('Could not fetch live funding sources from backend, using fallback data:', err);
    }
  }, []);

  const refreshApplications = React.useCallback(async () => {
    try {
      const response = await applicationApi.getApplications({ limit: 100 });
      if (response && response.success && response.data?.applications) {
        setApplications(response.data.applications);
      }
    } catch (err) {
      console.warn('Could not fetch live applications from backend, using fallback data:', err);
    }
  }, []);

  React.useEffect(() => {
    refreshIpos();
    refreshDematAccounts();
    refreshFundingSources();
    refreshApplications();
  }, [refreshIpos, refreshDematAccounts, refreshFundingSources, refreshApplications]);

  const summary: DashboardSummary = React.useMemo(() => {
    const statusCounts = {
      pending: 0,
      allotted: 0,
      partiallyAllotted: 0,
      notAllotted: 0,
    };
    let totalApplied = 0;
    let totalFunded = 0;
    let totalAllotted = 0;
    let totalRefund = 0;
    let totalRefundRec = 0;
    let totalRefundPend = 0;
    let totalGrossRev = 0;
    let totalGrossProf = 0;
    let totalComm = 0;
    let totalNetProf = 0;

    applications.forEach((app) => {
      totalApplied += app.appliedAmount || 0;
      totalFunded += app.actualFundedAmount || app.appliedAmount || 0;
      totalAllotted += app.allottedAmount || 0;
      totalRefund += app.refundAmount || 0;

      if (app.refundStatus?.code === 'RECEIVED') {
        totalRefundRec += app.refundAmount || 0;
      } else if (app.refundStatus?.code === 'PENDING') {
        totalRefundPend += app.refundAmount || 0;
      }

      if (app.status.code === 'PENDING') statusCounts.pending++;
      else if (app.status.code === 'ALLOTTED') statusCounts.allotted++;
      else if (app.status.code === 'PARTIALLY_ALLOTTED') statusCounts.partiallyAllotted++;
      else if (app.status.code === 'NOT_ALLOTTED') statusCounts.notAllotted++;

      if (app.salePrice && app.sharesAllotted > 0) {
        const rev = app.sharesAllotted * app.salePrice;
        const prof = rev - app.allottedAmount;
        const comm = prof > 0 ? (prof * (app.commissionRate || 0)) / 100 : 0;
        const net = prof - comm;

        totalGrossRev += rev;
        totalGrossProf += prof;
        totalComm += comm;
        totalNetProf += net;
      }
    });

    const overallRoi = totalAllotted > 0 ? (totalNetProf / totalAllotted) * 100 : 0;

    return {
      totalApplications: applications.length,
      statusCounts,
      totalAppliedAmount: totalApplied,
      totalActualFundedAmount: totalFunded,
      totalAllottedAmount: totalAllotted,
      totalRefundAmount: totalRefund,
      totalRefundReceived: totalRefundRec,
      totalRefundPending: totalRefundPend,
      totalGrossRevenue: totalGrossRev,
      totalGrossProfit: totalGrossProf,
      totalCommissionEarned: totalComm,
      totalNetProfit: totalNetProf,
      overallRoiPercentage: overallRoi || mockDashboardSummary.overallRoiPercentage,
    };
  }, [applications]);

  const addDematAccount = async (data: {
    holderTypeCode: AccountHolderType;
    holderName: string;
    panNumber: string | null;
    mobileNumber: string | null;
  }) => {
    try {
      const res = await dematAccountApi.createDematAccount({
        holderTypeCode: data.holderTypeCode,
        holderName: data.holderName,
        panNumber: data.panNumber,
        mobileNumber: data.mobileNumber || '',
      });

      if (res && res.success && res.data) {
        await refreshDematAccounts();
        return { success: true, data: res.data };
      }
      return { success: false, error: res?.message || 'Failed to add demat account' };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Failed to add demat account',
      };
    }
  };

  const updateDematAccount = async (
    id: number,
    data: { holderName?: string; panNumber?: string | null; mobileNumber?: string | null }
  ) => {
    try {
      const res = await dematAccountApi.updateDematAccount(id, {
        holderName: data.holderName,
        panNumber: data.panNumber,
        mobileNumber: data.mobileNumber || undefined,
      });
      if (res && res.success) {
        await refreshDematAccounts();
        return { success: true };
      }
      return { success: false, error: res?.message || 'Failed to update account' };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Failed to update account',
      };
    }
  };

  const deleteDematAccount = async (id: number) => {
    try {
      const res = await dematAccountApi.deleteDematAccount(id);
      if (res && res.success) {
        await refreshDematAccounts();
        return { success: true };
      }
      return { success: false, error: res?.message || 'Failed to delete account' };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Cannot delete demat account because IPO applications are currently linked to it',
      };
    }
  };

  const addFundingSource = async (data: {
    sourceTypeCode: 'EXISTING_INVESTOR' | 'OTHER_INVESTOR';
    dematAccountId?: number | null;
    investorName: string;
    mobileNumber?: string | null;
    bankCode: string;
    fundingMethodCode: 'UPI' | 'NETBANKING';
    upiId?: string | null;
    accountLastFour?: string | null;
  }) => {
    try {
      const res = await fundingSourceApi.createFundingSource({
        sourceTypeCode: data.sourceTypeCode,
        dematAccountId: data.sourceTypeCode === 'EXISTING_INVESTOR' ? data.dematAccountId : null,
        investorName: data.sourceTypeCode === 'OTHER_INVESTOR' ? data.investorName : undefined,
        mobileNumber: data.sourceTypeCode === 'OTHER_INVESTOR' ? data.mobileNumber : null,
        bankCode: data.bankCode,
        fundingMethodCode: data.fundingMethodCode,
        upiId: data.fundingMethodCode === 'UPI' ? data.upiId : null,
        accountLastFour: data.fundingMethodCode === 'NETBANKING' ? data.accountLastFour : null,
      });

      if (res && res.success && res.data) {
        await refreshFundingSources();
        return { success: true, data: res.data };
      }
      return { success: false, error: res?.message || 'Failed to create funding source' };
    } catch (err: any) {
      console.error('Failed to create funding source via API:', err);
      return {
        success: false,
        error: err?.message || 'Failed to create funding source on backend server',
      };
    }
  };

  const updateFundingSource = async (
    id: number,
    data: {
      bankCode?: string;
      fundingMethodCode?: 'UPI' | 'NETBANKING';
      upiId?: string | null;
      accountLastFour?: string | null;
      investorName?: string;
      mobileNumber?: string | null;
    }
  ) => {
    try {
      const res = await fundingSourceApi.updateFundingSource(id, data);
      if (res && res.success) {
        await refreshFundingSources();
        return { success: true };
      }
      return { success: false, error: res?.message || 'Failed to update funding source' };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update funding source' };
    }
  };

  const deleteFundingSource = async (id: number) => {
    try {
      const res = await fundingSourceApi.deleteFundingSource(id);
      if (res && res.success) {
        await refreshFundingSources();
        return { success: true };
      }
      return { success: false, error: res?.message || 'Failed to delete funding source' };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Cannot delete funding source because IPO applications are currently linked to it',
      };
    }
  };

  const createApplication = async (data: {
    ipoId: number;
    dematAccountId: number;
    fundingSourceId: number;
    applicationTypeCode: ApplicationTypeCode;
    categoryCode: ApplicationCategoryCode;
    lotsApplied: number;
    actualFundedAmount?: number;
    commissionRate?: number;
    panNumber?: string | null;
    identifierType?: string;
    identifierValue?: string;
  }) => {
    try {
      const apiRes = await applicationApi.createApplication({
        ipoId: data.ipoId,
        dematAccountId: data.dematAccountId,
        fundingSourceId: data.fundingSourceId,
        applicationTypeCode: data.applicationTypeCode,
        categoryCode: data.categoryCode,
        lotsApplied: data.lotsApplied,
        actualFundedAmount: data.actualFundedAmount,
        commissionRate: data.commissionRate || 0,
        panNumber: data.panNumber,
        identifierType: data.identifierType,
        identifierValue: data.identifierValue,
      });
      if (apiRes && apiRes.success && apiRes.data) {
        await refreshApplications();
        await refreshDematAccounts();
        return { success: true, data: apiRes.data };
      }
      return { success: false, error: apiRes?.message || 'Failed to create application' };
    } catch (e: any) {
      console.error('Backend API createApplication failed:', e);
      return { success: false, error: e?.message || 'Failed to create application' };
    }
  };

  const createBulkApplications = async (data: {
    ipoId: number;
    fundingSourceId?: number;
    applicationTypeCode?: ApplicationTypeCode;
    defaultCategoryCode?: ApplicationCategoryCode;
    defaultLotsApplied?: number;
    defaultCommissionRate?: number;
    applications: Array<{
      dematAccountId: number;
      fundingSourceId?: number;
      lotsApplied?: number;
      categoryCode?: ApplicationCategoryCode;
      commissionRate?: number;
      identifierType?: string;
      identifierValue?: string;
    }>;
  }) => {
    const ipo = ipos.find((i) => i.id === data.ipoId);
    if (!ipo) return { success: false, error: 'IPO not found' };

    const accountIds = data.applications.map((a) => a.dematAccountId);
    if (new Set(accountIds).size !== accountIds.length) {
      return { success: false, error: 'Duplicate Demat accounts detected within the batch.' };
    }

    const createdApps: Application[] = [];

    for (const item of data.applications) {
      const demat = dematAccounts.find((d) => d.id === item.dematAccountId);
      if (!demat) continue;

      const targetFundingId = item.fundingSourceId || data.fundingSourceId || fundingSources[0]?.id;
      const funding = fundingSources.find((f) => f.id === targetFundingId) || fundingSources[0];

      const lots = item.lotsApplied ?? data.defaultLotsApplied ?? 1;
      const cat = item.categoryCode ?? data.defaultCategoryCode ?? 'RETAIL';
      const comm = item.commissionRate ?? data.defaultCommissionRate ?? 0;
      const shares = lots * ipo.lotSize;
      const amount = shares * ipo.maxPrice;
      const appType = data.applicationTypeCode || (comm > 0 ? 'THIRD_PARTY' : 'NORMAL');
      const isThirdParty = appType === 'THIRD_PARTY';

      const refNumber = `APP-${ipo.symbol.slice(0, 2).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

      const newApp: Application = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        referenceNumber: refNumber,
        ipoId: ipo.id,
        ipo,
        dematAccountId: demat.id,
        dematAccount: demat,
        fundingSourceId: funding ? funding.id : 1,
        fundingSource: funding,
        lotsApplied: lots,
        sharesApplied: shares,
        appliedAmount: amount,
        actualFundedAmount: amount,
        commissionRate: comm,
        sharesAllotted: 0,
        allottedAmount: 0,
        refundAmount: 0,
        salePrice: null,
        saleDate: null,
        identifierType: item.identifierType || 'PAN number',
        identifierValue: item.identifierValue || demat.panNumber || '',
        applicationType: {
          code: appType,
          displayName: isThirdParty ? 'Third party' : 'Normal',
        },
        category: {
          code: cat,
          displayName: cat === 'SHNI' ? 'sHNI' : cat === 'BHNI' ? 'bHNI' : cat === 'SHAREHOLDER' ? 'Shareholder' : 'Retail',
        },
        status: { code: 'PENDING', displayName: 'Pending' },
        refundStatus: { code: 'NOT_APPLICABLE', displayName: 'Not applicable' },
        settlementStatus: {
          code: isThirdParty ? 'PENDING' : 'NOT_REQUIRED',
          displayName: isThirdParty ? 'Pending' : 'Not required',
        },
        createdAt: new Date().toISOString(),
        history: [
          {
            timestamp: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' IST',
            title: 'Bulk application created',
            description: `Applied ${lots} lots (${shares} shares)`,
          },
        ],
      };

      createdApps.push(newApp);
    }

    setApplications((prev) => [...createdApps, ...prev]);
    return { success: true, count: createdApps.length };
  };

  const recordAllotment = async (
    applicationId: number,
    statusCode: ApplicationStatusCode,
    sharesAllotted?: number
  ) => {
    setApplications((prev) =>
      prev.map((app) => {
        if (app.id === applicationId) {
          const shares =
            statusCode === 'ALLOTTED'
              ? (sharesAllotted !== undefined ? sharesAllotted : app.sharesApplied)
              : statusCode === 'PARTIALLY_ALLOTTED'
              ? (sharesAllotted || Math.floor(app.sharesApplied / 2))
              : 0;

          const allottedAmt = shares * app.ipo.maxPrice;
          const refundAmt = app.appliedAmount - allottedAmt;
          const refundStat =
            refundAmt > 0
              ? 'PENDING'
              : 'NOT_APPLICABLE';

          const statusDisplay =
            statusCode === 'ALLOTTED'
              ? 'Allotted'
              : statusCode === 'PARTIALLY_ALLOTTED'
              ? 'Partially allotted'
              : 'Not allotted';

          return {
            ...app,
            sharesAllotted: shares,
            allottedAmount: allottedAmt,
            refundAmount: refundAmt,
            status: { code: statusCode, displayName: statusDisplay },
            refundStatus: {
              code: refundStat,
              displayName: refundAmt > 0 ? `₹${(refundAmt / 1000).toFixed(0)}k pending` : 'None due',
            },
            history: [
              {
                timestamp: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' IST',
                title: 'Allotment recorded',
                description: `${shares} shares allotted (${statusDisplay})`,
              },
              ...(app.history || []),
            ],
          };
        }
        return app;
      })
    );
    return { success: true };
  };

  const batchRecordAllotment = async (
    _ipoId: number,
    items: Array<{ applicationId: number; statusCode: ApplicationStatusCode; sharesAllotted?: number }>
  ) => {
    for (const item of items) {
      await recordAllotment(item.applicationId, item.statusCode, item.sharesAllotted);
    }
    return { success: true };
  };

  const recordRefund = async (applicationId: number, refundAmount?: number) => {
    setApplications((prev) =>
      prev.map((app) => {
        if (app.id === applicationId) {
          const amt = refundAmount !== undefined ? refundAmount : app.refundAmount;
          return {
            ...app,
            refundAmount: amt,
            refundStatus: { code: 'RECEIVED', displayName: `₹${(amt / 1000).toFixed(0)}k received` },
            history: [
              {
                timestamp: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' IST',
                title: 'Refund received',
                description: `Refund of ₹${amt.toLocaleString('en-IN')} confirmed received`,
              },
              ...(app.history || []),
            ],
          };
        }
        return app;
      })
    );
    return { success: true };
  };

  const settleApplication = async (
    applicationId: number,
    data: { salePrice: number; saleDate: string }
  ) => {
    try {
      const res = await applicationApi.settleApplication(applicationId, data);
      if (res && res.success) {
        await refreshApplications();
        return { success: true };
      }
      return { success: false, error: res?.message || 'Failed to settle application' };
    } catch (err: any) {
      console.warn('Backend API settlement failed, falling back to local state:', err);
      // Local fallback
      setApplications((prev) =>
        prev.map((app) => {
          if (app.id === applicationId) {
            const rev = app.sharesAllotted * data.salePrice;
            const grossProf = rev - (app.allottedAmount || 0);
            const commAmt = grossProf > 0 ? (grossProf * (app.commissionRate || 0)) / 100 : 0;
            const netProf = grossProf - commAmt;
            const roi = app.allottedAmount > 0 ? (netProf / app.allottedAmount) * 100 : 0;
            return {
              ...app,
              salePrice: data.salePrice,
              saleDate: data.saleDate,
              grossRevenue: rev,
              grossProfit: grossProf,
              commissionAmount: commAmt,
              netProfit: netProf,
              roiPercentage: roi,
              status: { code: 'SETTLED', displayName: 'Settled' },
              settlementStatus: { code: 'SETTLED', displayName: 'Settled' },
            };
          }
          return app;
        })
      );
      return { success: true };
    }
  };

  const recordSale = async (applicationId: number, salePrice: number, saleDate: string) => {
    return settleApplication(applicationId, { salePrice, saleDate });
  };

  const closeApplication = async (applicationId: number) => {
    try {
      const res = await applicationApi.closeApplication(applicationId);
      if (res && res.success) {
        await refreshApplications();
        return { success: true };
      }
      return { success: false, error: res?.message || 'Failed to close application' };
    } catch (err: any) {
      console.warn('Backend API close application failed, falling back to local state:', err);
      setApplications((prev) =>
        prev.map((app) => {
          if (app.id === applicationId) {
            return {
              ...app,
              status: { id: 54, code: 'CLOSED', displayName: 'Closed' },
              closedAt: new Date().toISOString(),
            };
          }
          return app;
        })
      );
      return { success: true };
    }
  };

  const updateSettlement = async (
    applicationId: number,
    settlementStatusCode: 'NOT_REQUIRED' | 'PENDING' | 'SETTLED'
  ) => {
    setApplications((prev) =>
      prev.map((app) => {
        if (app.id === applicationId) {
          const display =
            settlementStatusCode === 'SETTLED'
              ? 'Settled'
              : settlementStatusCode === 'PENDING'
              ? 'Pending'
              : 'Not required';

          return {
            ...app,
            settlementStatus: { code: settlementStatusCode, displayName: display },
            history: [
              {
                timestamp: new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' IST',
                title: `Settlement status updated to ${display}`,
              },
              ...(app.history || []),
            ],
          };
        }
        return app;
      })
    );
    return { success: true };
  };

  const updateIpoAllotmentStatus = (ipoId: number, isDeclared: boolean) => {
    setIpos((prev) =>
      prev.map((ipo) =>
        ipo.id === ipoId
          ? {
              ...ipo,
              isAllotmentDeclared: isDeclared,
              allotmentDeclaredAt: isDeclared ? new Date().toISOString() : null,
              status: isDeclared ? { code: 'ALLOTTED', displayName: 'Allotted' } : ipo.status,
            }
          : ipo
      )
    );
  };

  return (
    <DataContext.Provider
      value={{
        ipos,
        refreshIpos,
        dematAccounts,
        refreshDematAccounts,
        fundingSources,
        refreshFundingSources,
        applications,
        refreshApplications,
        summary,
        addDematAccount,
        updateDematAccount,
        deleteDematAccount,
        addFundingSource,
        updateFundingSource,
        deleteFundingSource,
        createApplication,
        createBulkApplications,
        recordAllotment,
        batchRecordAllotment,
        recordRefund,
        recordSale,
        settleApplication,
        closeApplication,
        updateSettlement,
        updateIpoAllotmentStatus,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};
