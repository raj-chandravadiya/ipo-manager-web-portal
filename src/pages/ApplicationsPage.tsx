import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  MoreVertical,
  Eye,
  X,
  TrendingUp,
  Archive,
  Loader2,
  RefreshCw,
  Clock,
  CheckCircle2,
  Trash2,
  Copy,
  Check,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { usePrivacy } from '@/context/PrivacyContext';
import { ENABLE_IPO_PREMIUM_DATA } from '@/config/features';
import {
  applicationApi,
  ipoApi,
  allotmentApi,
  type ApplicationQueryParams,
  type AllotmentCheckResult,
  type ApiError,
} from '@/services/api';
import type { Application } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { StatusTabBar, SwipeTabPager, type StatusTabOption } from '@/components/ui/StatusTabBar';
import { Toast } from '@/components/ui/Toast';
import { ApplicationDetailModal } from '@/components/applications/ApplicationDetailModal';
import { SettleApplicationModal } from '@/components/applications/SettleApplicationModal';
import { CloseApplicationModal } from '@/components/applications/CloseApplicationModal';
import { DeleteApplicationModal } from '@/components/applications/DeleteApplicationModal';
import { ManualAllotmentModal } from '@/components/applications/ManualAllotmentModal';
import { WhatsAppButton } from '@/components/ui/WhatsAppButton';
import { formatINR, formatDate, copyToClipboard } from '@/utils/formatters';
import {
  resolveAllotmentBucket,
  getAllotmentSortRank,
  getAllotmentCardClasses,
  getAllotmentTableRowClasses,
} from '@/utils/allotment';

const APPLICATION_STATUS_TABS: StatusTabOption[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'ALLOTMENT', label: 'Alloted / Not Alloted', mobileFlexClass: 'flex-[1.55]' },
  { value: 'LISTED', label: 'Listed' },
  { value: 'SETTLED', label: 'Settled' },
  { value: 'CLOSED', label: 'Closed' },
];

const VALID_APPLICATION_STATUS_TABS = new Set([
  'PENDING',
  'ALLOTMENT',
  'LISTED',
  'SETTLED',
  'CLOSED',
]);

export const ApplicationsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { formatPan } = usePrivacy();
  const [copiedPanId, setCopiedPanId] = useState<number | null>(null);
  const {
    ipos,
    applications: contextApplications,
    refreshApplications,
    refreshDematAccounts,
    refreshFundingSources,
  } = useData();

  const handleCopyPan = useCallback(async (appId: number, rawPan: string) => {
    const ok = await copyToClipboard(rawPan);
    if (ok) {
      setCopiedPanId(appId);
      setTimeout(() => {
        setCopiedPanId((prev) => (prev === appId ? null : prev));
      }, 1500);
    }
  }, []);

  const initialStatusParam = (searchParams.get('status') || '').toUpperCase();
  const initialStatus = VALID_APPLICATION_STATUS_TABS.has(initialStatusParam)
    ? initialStatusParam
    : 'PENDING';

  const [appsByStatus, setAppsByStatus] = useState<
    Record<
      string,
      {
        items: Application[];
        total: number;
        totalPages: number;
        loaded: boolean;
        loading: boolean;
        filterSig: string;
      }
    >
  >({});
  const appsByStatusRef = useRef(appsByStatus);
  appsByStatusRef.current = appsByStatus;

  const [searchQuery, setSearchQuery] = useState('');
  const [ipoFilter, setIpoFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(20);
  const [showMobileSearch, setShowMobileSearch] = useState(false);

  useEffect(() => {
    const param = (searchParams.get('status') || '').toUpperCase();
    if (VALID_APPLICATION_STATUS_TABS.has(param) && param !== statusFilter) {
      setStatusFilter(param);
    }
  }, [searchParams]);

  // Selected Application for "View Details" Modal
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);

  // Application for "Settle Application" Modal
  const [settlingApp, setSettlingApp] = useState<Application | null>(null);

  // Application for "Close Application" Confirmation Modal
  const [closingApp, setClosingApp] = useState<Application | null>(null);

  // Application for "Delete Application" Confirmation Modal
  const [deletingApp, setDeletingApp] = useState<Application | null>(null);

  // Application for "Add Manual Allotment" Modal
  const [manualAllotmentApp, setManualAllotmentApp] = useState<Application | null>(null);

  // Toast feedback state
  const [toast, setToast] = useState<{
    isOpen: boolean;
    variant: 'success' | 'error' | 'warning' | 'info';
    title: string;
    message: string;
  }>({
    isOpen: false,
    variant: 'success',
    title: '',
    message: '',
  });

  // Fetch applications from API for the selected status
  const [cmpLoadingIds, setCmpLoadingIds] = useState<Record<number, boolean>>({});
  const [checkingAllotmentIds, setCheckingAllotmentIds] = useState<Record<number, boolean>>({});
  const [allotmentResults, setAllotmentResults] = useState<Record<number, AllotmentCheckResult>>({});
  const [allotmentErrors, setAllotmentErrors] = useState<Record<number, string>>({});
  const [isBulkCheckingAllotment, setIsBulkCheckingAllotment] = useState(false);

  const checkSingleApplicationAllotment = useCallback(
    async (app: Application, force = false): Promise<AllotmentCheckResult | null> => {
      setCheckingAllotmentIds((prev) => ({ ...prev, [app.id]: true }));
      setAllotmentErrors((prev) => {
        const next = { ...prev };
        delete next[app.id];
        return next;
      });

      try {
        const res = await allotmentApi.checkApplicationAllotment(app.id, force);
        if (res?.success && res.data) {
          const result = res.data;
          setAllotmentResults((prev) => ({ ...prev, [app.id]: result }));
          if (result.status === 'ALLOTTED' || result.status === 'NOT_ALLOTTED') {
            setAppsByStatus((prev) => {
              const next: typeof prev = {};
              for (const [k, entry] of Object.entries(prev)) {
                next[k] = {
                  ...entry,
                  items: entry.items.map((row) => {
                    if (row.id !== app.id) return row;
                    const price = Number(row.ipo?.maxPrice || 0);
                    const allottedAmount =
                      price > 0
                        ? Number((result.sharesAllotted * price).toFixed(2))
                        : row.allottedAmount;
                    const refundAmount = Math.max(
                      0,
                      Number(((row.appliedAmount || 0) - allottedAmount).toFixed(2)),
                    );
                    return {
                      ...row,
                      sharesAllotted: result.sharesAllotted,
                      allottedAmount,
                      refundAmount,
                    };
                  }),
                };
              }
              return next;
            });
          }
          return result;
        }
        return null;
      } catch (err: any) {
        const apiError = err as ApiError;
        setAllotmentErrors((prev) => ({
          ...prev,
          [app.id]: apiError?.message || 'Unable to verify allotment right now.',
        }));
        return null;
      } finally {
        setCheckingAllotmentIds((prev) => {
          const next = { ...prev };
          delete next[app.id];
          return next;
        });
      }
    },
    [],
  );

  const refreshStaleCmpForApps = useCallback(async (apps: Application[]) => {
    if (!ENABLE_IPO_PREMIUM_DATA) return;
    const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const staleIpoIds: number[] = [];
    const seen = new Set<number>();

    for (const app of apps) {
      const ipo = app.ipo;
      if (!ipo?.id || ipo.status?.code !== 'LISTED' || seen.has(ipo.id)) continue;
      seen.add(ipo.id);
      const fetchedMs = ipo.currentPriceFetchedAt ? Date.parse(ipo.currentPriceFetchedAt) : NaN;
      if (Number.isNaN(fetchedMs) || nowMs - fetchedMs > TWO_HOURS_MS) {
        staleIpoIds.push(ipo.id);
      }
    }

    if (staleIpoIds.length === 0) return;

    setCmpLoadingIds((prev) => {
      const next = { ...prev };
      for (const id of staleIpoIds) next[id] = true;
      return next;
    });

    try {
      const cmpRes = await ipoApi.getBatchIpoCurrentPrices(staleIpoIds);
      if (cmpRes?.success && cmpRes.data?.items) {
        const byId = new Map(cmpRes.data.items.map((item) => [item.id, item]));
        setAppsByStatus((prev) => {
          const next: typeof prev = {};
          for (const [k, entry] of Object.entries(prev)) {
            next[k] = {
              ...entry,
              items: entry.items.map((appItem) => {
                const updated = appItem.ipo?.id ? byId.get(appItem.ipo.id) : undefined;
                if (!updated || !appItem.ipo) return appItem;
                return {
                  ...appItem,
                  ipo: {
                    ...appItem.ipo,
                    currentPrice: updated.currentPrice,
                    currentPercentage: updated.currentPercentage,
                    currentPriceFetchedAt: updated.currentPriceFetchedAt,
                  },
                };
              }),
            };
          }
          return next;
        });
      }
    } catch {
      // ignore transient error cleanly and keep cached values
    } finally {
      setCmpLoadingIds((prev) => {
        const next = { ...prev };
        for (const id of staleIpoIds) delete next[id];
        return next;
      });
    }
  }, []);

  const currentFilterSig = `${ipoFilter}|${limit}`;
  const filterSigRef = useRef(currentFilterSig);
  filterSigRef.current = currentFilterSig;

  const fetchApplicationsByStatus = useCallback(
    async (status: string, targetPage = 1, ipoId?: string, isPrefetch = false) => {
      const requestSig = `${ipoId || 'ALL'}|${limit}`;
      const existing = appsByStatusRef.current[status];

      if (isPrefetch && existing?.loaded && existing.filterSig === requestSig) {
        return;
      }

      if (!isPrefetch) {
        setAllotmentResults({});
        setAllotmentErrors({});
        setCheckingAllotmentIds({});
      }

      setAppsByStatus((prev) => {
        const cur = prev[status];
        const keepOld = cur && cur.filterSig === requestSig && cur.loaded;
        return {
          ...prev,
          [status]: {
            items: keepOld ? cur.items : [],
            total: keepOld ? cur.total : 0,
            totalPages: keepOld ? cur.totalPages : 1,
            loaded: Boolean(keepOld),
            loading: !keepOld || !isPrefetch,
            filterSig: requestSig,
          },
        };
      });

      try {
        const params: ApplicationQueryParams = {
          status,
          page: targetPage,
          limit,
        };
        if (ipoId && ipoId !== 'ALL') {
          params.ipoId = Number(ipoId);
        }
        const res = await applicationApi.getApplications(params);
        if (filterSigRef.current !== requestSig) return;

        if (res && res.success && res.data?.applications) {
          const items = res.data.applications;
          const total = res.data.total ?? items.length;
          const totalPages = res.data.totalPages ?? Math.max(1, Math.ceil(total / limit));
          setAppsByStatus((prev) => ({
            ...prev,
            [status]: {
              items,
              total,
              totalPages,
              loaded: true,
              loading: false,
              filterSig: requestSig,
            },
          }));
          if (!isPrefetch && (status === 'LISTED' || status === 'SETTLED' || status === 'CLOSED')) {
            void refreshStaleCmpForApps(items);
          }
        } else {
          setAppsByStatus((prev) => ({
            ...prev,
            [status]: {
              items: [],
              total: 0,
              totalPages: 1,
              loaded: true,
              loading: false,
              filterSig: requestSig,
            },
          }));
        }
      } catch (err) {
        if (!isPrefetch) {
          console.error('Failed to fetch applications for status:', status, err);
          setAppsByStatus((prev) => ({
            ...prev,
            [status]: {
              items: [],
              total: 0,
              totalPages: 1,
              loaded: true,
              loading: false,
              filterSig: requestSig,
            },
          }));
        }
      } finally {
        if (filterSigRef.current === requestSig) {
          setAppsByStatus((prev) => {
            const cur = prev[status];
            if (!cur) return prev;
            return {
              ...prev,
              [status]: {
                ...cur,
                loading: false,
              },
            };
          });
        }
      }
    },
    [limit, refreshStaleCmpForApps],
  );

  const handleCheckSingleAllotment = useCallback(
    async (app: Application, force = false) => {
      const result = await checkSingleApplicationAllotment(app, force);
      if (result && (result.status === 'ALLOTTED' || result.status === 'NOT_ALLOTTED')) {
        void refreshApplications();
        void fetchApplicationsByStatus(statusFilter, page, ipoFilter);
        if (app.ipo?.status?.code === 'LISTED') {
          setToast({
            isOpen: true,
            variant: 'success',
            title:
              result.status === 'ALLOTTED'
                ? 'Application Moved to Listed'
                : 'Application Moved to Closed',
            message:
              result.status === 'ALLOTTED'
                ? `Allotted ${result.sharesAllotted} shares. Application transitioned to Listed.`
                : '0 shares allotted on a listed IPO. Application transitioned to Closed.',
          });
        }
      }
    },
    [checkSingleApplicationAllotment, refreshApplications, fetchApplicationsByStatus, statusFilter, page, ipoFilter],
  );

  // Fetch active tab and silently pre-warm immediate neighbor tabs so parallel swiping is instant
  useEffect(() => {
    void fetchApplicationsByStatus(statusFilter, page, ipoFilter, false);

    const activeIdx = APPLICATION_STATUS_TABS.findIndex((t) => t.value === statusFilter);
    if (activeIdx !== -1) {
      const prevTab = APPLICATION_STATUS_TABS[activeIdx - 1];
      const nextTab = APPLICATION_STATUS_TABS[activeIdx + 1];
      if (prevTab) void fetchApplicationsByStatus(prevTab.value, 1, ipoFilter, true);
      if (nextTab) void fetchApplicationsByStatus(nextTab.value, 1, ipoFilter, true);
    }
  }, [statusFilter, page, limit, ipoFilter, fetchApplicationsByStatus]);

  // Three-dots dropdown menu state
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  // Close action dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleStatusChange = (nextStatus: string) => {
    if (nextStatus === statusFilter) return;
    setStatusFilter(nextStatus);
    setPage(1);
    setSearchParams(nextStatus === 'PENDING' ? {} : { status: nextStatus }, { replace: true });
    setActiveMenuId(null);
  };

  // Reset search & IPO filter while staying in the current status section
  const handleResetFilters = () => {
    setSearchQuery('');
    setIpoFilter('ALL');
    setPage(1);
    setLimit(20);
    setShowMobileSearch(false);
    setActiveMenuId(null);
  };

  // Resolve cached/live records for any tab, falling back to preloaded context apps for neighbors
  const getTabData = (tabStatus: string, targetPage = 1) => {
    const entry = appsByStatus[tabStatus];
    const hasFreshEntry = entry && entry.filterSig === currentFilterSig;

    let rawItems: Application[];
    let total: number;
    let totalPages: number;
    let tabLoading: boolean;

    if (hasFreshEntry && entry.loaded) {
      rawItems = entry.items;
      total = entry.total;
      totalPages = entry.totalPages || 1;
      tabLoading = false;
    } else if (contextApplications.length > 0 && (!hasFreshEntry || entry.loading)) {
      const matched = contextApplications.filter((app) => {
        const code = (app.status?.code || '').toUpperCase();
        const matchesStatus =
          tabStatus === 'ALLOTMENT'
            ? code === 'ALLOTMENT' ||
              code === 'ALLOTTED' ||
              code === 'NOT_ALLOTTED' ||
              code === 'PARTIALLY_ALLOTTED'
            : code === tabStatus;
        const matchesIpo = ipoFilter === 'ALL' || String(app.ipoId) === ipoFilter;
        return matchesStatus && matchesIpo;
      });
      total = matched.length;
      totalPages = Math.max(1, Math.ceil(total / limit));
      rawItems = matched.slice((targetPage - 1) * limit, targetPage * limit);
      tabLoading = false;
    } else {
      rawItems = [];
      total = 0;
      totalPages = 1;
      tabLoading = !hasFreshEntry || entry.loading;
    }

    const filtered = rawItems.filter((app) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const matchIpo = app.ipo?.companyName?.toLowerCase().includes(q);
      const matchHolder = app.dematAccount?.holderName?.toLowerCase().includes(q);
      const matchRef = app.referenceNumber?.toLowerCase().includes(q);
      const matchFunding = app.fundingSource?.displayLabel?.toLowerCase().includes(q);
      const matchPan = (app.panNumber || app.dematAccount?.panNumber || '')
        .toLowerCase()
        .includes(q);
      return Boolean(matchIpo || matchHolder || matchRef || matchFunding || matchPan);
    });

    const sortedFiltered =
      tabStatus === 'ALLOTMENT'
        ? [...filtered].sort((a, b) => {
            const aRes = allotmentResults[a.id];
            const bRes = allotmentResults[b.id];
            const aStatus = aRes?.status ?? a.allotmentCheck?.status ?? null;
            const bStatus = bRes?.status ?? b.allotmentCheck?.status ?? null;
            const aShares =
              aStatus === 'ALLOTTED'
                ? (aRes?.sharesAllotted ?? a.allotmentCheck?.sharesAllotted ?? a.sharesAllotted ?? 0)
                : 0;
            const bShares =
              bStatus === 'ALLOTTED'
                ? (bRes?.sharesAllotted ?? b.allotmentCheck?.sharesAllotted ?? b.sharesAllotted ?? 0)
                : 0;
            const aBucket = resolveAllotmentBucket({
              effectiveStatus: aStatus,
              sharesAllotted: aShares,
              appStatusCode: a.status?.code,
              isIpoAllotmentEligible: true,
            });
            const bBucket = resolveAllotmentBucket({
              effectiveStatus: bStatus,
              sharesAllotted: bShares,
              appStatusCode: b.status?.code,
              isIpoAllotmentEligible: true,
            });
            return getAllotmentSortRank(aBucket) - getAllotmentSortRank(bBucket);
          })
        : filtered;

    return { filteredApps: sortedFiltered, totalCount: total, totalPages, loading: tabLoading };
  };

  const getTabColumnFlags = (tabStatus: string) => {
    const showAllottedShares =
      tabStatus === 'ALLOTMENT' ||
      tabStatus === 'LISTED' ||
      tabStatus === 'SETTLED' ||
      tabStatus === 'CLOSED';
    const canCheckAllotmentColumn = tabStatus === 'ALLOTMENT';
    const showListingPrice =
      ENABLE_IPO_PREMIUM_DATA &&
      (tabStatus === 'LISTED' || tabStatus === 'SETTLED' || tabStatus === 'CLOSED');
    const showCurrentPrice =
      ENABLE_IPO_PREMIUM_DATA &&
      (tabStatus === 'LISTED' || tabStatus === 'SETTLED' || tabStatus === 'CLOSED');
    const showSellPrice = tabStatus === 'SETTLED' || tabStatus === 'CLOSED';
    const showRealizedProfit = tabStatus === 'SETTLED' || tabStatus === 'CLOSED';
    const showNetProfit = tabStatus === 'CLOSED';
    const showStatus = false;
    const totalColumnCount =
      6 +
      (showAllottedShares ? 1 : 0) +
      (showListingPrice ? 1 : 0) +
      (showCurrentPrice ? 1 : 0) +
      (showSellPrice ? 1 : 0) +
      (showRealizedProfit ? 1 : 0) +
      (showNetProfit ? 1 : 0) +
      (showStatus ? 1 : 0) +
      1;

    return {
      showAllottedShares,
      canCheckAllotmentColumn,
      showListingPrice,
      showCurrentPrice,
      showSellPrice,
      showRealizedProfit,
      showNetProfit,
      showStatus,
      totalColumnCount,
    };
  };

  const activeTabData = getTabData(statusFilter, page);
  const activeTabFlags = getTabColumnFlags(statusFilter);
  const recheckableAllotmentApps = activeTabFlags.canCheckAllotmentColumn
    ? [...activeTabData.filteredApps]
    : [];
  const loading = activeTabData.loading;
  const filteredApps = activeTabData.filteredApps;
  const canCheckAllotmentColumn = activeTabFlags.canCheckAllotmentColumn;

  const handleCheckAllAllotments = async () => {
    if (isBulkCheckingAllotment) return;
    const targets = [...recheckableAllotmentApps];
    if (targets.length === 0) return;

    setIsBulkCheckingAllotment(true);
    let checkedCount = 0;

    try {
      for (const app of targets) {
        await checkSingleApplicationAllotment(app, true);
        checkedCount++;
      }
      void refreshApplications();
      void fetchApplicationsByStatus(statusFilter, page, ipoFilter);
      setToast({
        isOpen: true,
        variant: 'success',
        title: 'Allotment check completed',
        message: `Checked ${checkedCount} application${checkedCount === 1 ? '' : 's'} one by one.`,
      });
    } finally {
      setIsBulkCheckingAllotment(false);
    }
  };

  const computeListedGrossProfit = (
    tabStatus: string,
    app: Application,
    allottedCount: number,
    sharePrice: number | null,
  ): { amount: number; percentage: number | null } | null => {
    if (tabStatus !== 'LISTED' || !ENABLE_IPO_PREMIUM_DATA || allottedCount <= 0) return null;
    const cmpVal = app.ipo?.currentPrice != null ? Number(app.ipo.currentPrice) : null;
    if (cmpVal === null || !Number.isFinite(cmpVal)) return null;
    const invested =
      (app.allottedAmount || 0) > 0
        ? Number(app.allottedAmount)
        : sharePrice != null && sharePrice > 0
          ? allottedCount * Number(sharePrice)
          : 0;
    const amount = Number((allottedCount * cmpVal - invested).toFixed(2));
    const percentage = invested > 0 ? Number(((amount / invested) * 100).toFixed(1)) : null;
    return { amount, percentage };
  };

  const isFiltersActive = searchQuery.trim() !== '' || ipoFilter !== 'ALL';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <PageHeader
        title="Applications"
        description="Follow every bid from funding through allotment, refund and settlement."
        className="flex-row items-start sm:items-center justify-between gap-3"
        actions={
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate('/applications/new')}
            aria-label="New Applications"
            className="gap-1.5 w-10 h-10 p-0 md:w-auto md:h-auto md:px-4 md:py-2 justify-center shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden md:inline">New Applications</span>
          </Button>
        }
      />

      {/* Main Application Register Card - Outer box removed on mobile so cards span full width */}
      <Card className="bg-transparent border-0 shadow-none md:bg-white md:border md:border-surface-border md:shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <CardContent className="p-0 md:p-6 space-y-4">
          {/* Mobile Compact Toolbar */}
          <div className="md:hidden space-y-3">
            {/* IPO Selector + Recheck All (when available) + Search Button */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0">
                <Select
                  value={ipoFilter}
                  onChange={(e) => {
                    setIpoFilter(e.target.value);
                    setPage(1);
                  }}
                  options={[
                    { value: 'ALL', label: 'All IPOs' },
                    ...ipos.map((i) => ({ value: i.id.toString(), label: i.companyName })),
                  ]}
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {canCheckAllotmentColumn && !loading && filteredApps.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleCheckAllAllotments()}
                    disabled={
                      loading ||
                      isBulkCheckingAllotment ||
                      recheckableAllotmentApps.length === 0
                    }
                    title="Recheck all allotments"
                    aria-label="Recheck all allotments"
                    className="p-2.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#0e4b3e] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${
                        isBulkCheckingAllotment ? 'animate-spin text-[#0e4b3e]' : ''
                      }`}
                    />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowMobileSearch((prev) => !prev)}
                  aria-label="Toggle search"
                  className={`p-2.5 rounded-lg border transition-colors ${
                    showMobileSearch || searchQuery
                      ? 'bg-[#e8f5ee] border-emerald-300 text-[#0e4b3e]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
            </div>

            {(showMobileSearch || searchQuery) && (
              <div className="relative">
                <Input
                  placeholder="Search by IPO, holder or reference"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  prefixIcon={<Search className="w-4 h-4 text-slate-400" />}
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setShowMobileSearch(false);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Controls Row: Search + IPO selector (Desktop) */}
          <div className="hidden md:flex md:items-end gap-4">
            <div className="flex-1">
              <Input
                label="Search issues"
                placeholder="Search by IPO, holder or reference"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                prefixIcon={<Search className="w-4 h-4 text-slate-400" />}
              />
            </div>
            <div className="flex-1">
              <Select
                label="IPO"
                value={ipoFilter}
                onChange={(e) => {
                  setIpoFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All IPOs' },
                  ...ipos.map((i) => ({ value: i.id.toString(), label: i.companyName })),
                ]}
              />
            </div>
            {isFiltersActive && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium transition-colors pb-3 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Status Section Switcher (Below IPO & Search controls) */}
          <StatusTabBar
            options={APPLICATION_STATUS_TABS}
            value={statusFilter}
            onChange={handleStatusChange}
          />

          {/* Directory Listing */}
          <SwipeTabPager
            options={APPLICATION_STATUS_TABS}
            value={statusFilter}
            onChange={handleStatusChange}
            containerRef={menuContainerRef}
            className="mt-2 min-h-[calc(100dvh-17rem)] md:min-h-0"
            renderPane={(tabStatus, { isActive }) => {
              const activePage = isActive ? page : 1;
              const { filteredApps, totalCount, totalPages, loading } = getTabData(
                tabStatus,
                activePage,
              );
              const startIdx = totalCount === 0 ? 0 : (activePage - 1) * limit + 1;
              const endIdx = Math.min(activePage * limit, totalCount);
              const {
                showAllottedShares,
                canCheckAllotmentColumn,
                showListingPrice,
                showCurrentPrice,
                showSellPrice,
                showRealizedProfit,
                showNetProfit,
                showStatus,
                totalColumnCount,
              } = getTabColumnFlags(tabStatus);

              return (
                <div className="min-h-[calc(100dvh-17rem)] md:min-h-0 flex flex-col justify-between gap-4">
                  <div className="space-y-4 md:space-y-5">
            {/* Mobile Card List (Single-Column Full Width, Fixed Height) */}
            <div className="md:hidden space-y-3">
              {loading ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-medium text-slate-500">
                      Loading applications...
                    </span>
                  </div>
                </div>
              ) : filteredApps.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <Search className="w-7 h-7 stroke-1.5" />
                    <p className="text-sm font-medium text-slate-600">
                      No applications found for this status.
                    </p>
                    {isFiltersActive && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-1 text-xs font-semibold text-[#0e4b3e] hover:underline"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                filteredApps.map((app) => {
                  const sharePrice =
                    app.ipo?.maxPrice != null
                      ? app.ipo.maxPrice
                      : app.appliedAmount && app.sharesApplied
                      ? app.appliedAmount / app.sharesApplied
                      : null;

                  const isChecking = Boolean(checkingAllotmentIds[app.id]);
                  const result = allotmentResults[app.id];
                  const savedCheck = app.allotmentCheck ?? null;
                  const hasAllotmentRecord = Boolean(result || savedCheck);
                  const effectiveStatus = result?.status ?? savedCheck?.status ?? null;
                  const rowError = allotmentErrors[app.id];
                  const allottedCount =
                    effectiveStatus === 'ALLOTTED'
                      ? (result?.sharesAllotted ??
                        savedCheck?.sharesAllotted ??
                        app.sharesAllotted ??
                        0)
                      : !canCheckAllotmentColumn
                        ? (app.sharesAllotted || 0)
                        : 0;
                  const isNotApplied =
                    effectiveStatus === 'NOT_APPLIED' || effectiveStatus === 'NOT_FOUND';
                  const isRegistrarMissing =
                    effectiveStatus === 'NOT_AVAILABLE' ||
                    (effectiveStatus === 'NOT_DECLARED' &&
                      (app.ipo?.status?.code === 'ALLOTTED' ||
                        app.ipo?.status?.code === 'LISTED'));

                  const canSettle =
                    tabStatus !== 'ALLOTMENT' &&
                    app.status?.code !== 'ALLOTMENT' &&
                    app.status?.code !== 'ALLOTTED' &&
                    (app.status?.code === 'LISTED' ||
                      app.ipo?.status?.code === 'LISTED' ||
                      tabStatus === 'LISTED') &&
                    app.status?.code !== 'SETTLED' &&
                    app.settlementStatus?.code !== 'SETTLED' &&
                    app.status?.code !== 'CLOSED' &&
                    (app.sharesAllotted || 0) > 0 &&
                    app.salePrice === null;

                  const canClose =
                    (app.status?.code === 'SETTLED' ||
                      app.settlementStatus?.code === 'SETTLED' ||
                      tabStatus === 'SETTLED') &&
                    app.status?.code !== 'CLOSED';

                  const isMenuOpen = activeMenuId === app.id;

                  const grossVal = app.grossProfit ?? null;
                  const commVal =
                    app.commissionAmount != null
                      ? app.commissionAmount
                      : grossVal != null && grossVal > 0 && (app.commissionRate || 0) > 0
                      ? Number(((grossVal * (app.commissionRate || 0)) / 100).toFixed(2))
                      : 0;
                  const netVal =
                    app.netProfit != null
                      ? app.netProfit
                      : grossVal != null
                      ? Number((grossVal - commVal).toFixed(2))
                      : null;

                  const gmpVal =
                    app.ipo?.gmpPrice != null ? Number(app.ipo.gmpPrice) : null;
                  const gmpPct =
                    app.ipo?.gmpPercentage != null ? Number(app.ipo.gmpPercentage) : null;
                  const isGmpPositive =
                    (gmpPct !== null && gmpPct > 0) || (gmpVal !== null && gmpVal > 0);
                  const isGmpNegative =
                    (gmpPct !== null && gmpPct < 0) || (gmpVal !== null && gmpVal < 0);

                  const isCmpLoading = Boolean(app.ipo?.id && cmpLoadingIds[app.ipo.id]);
                  const listedGrossProfit = computeListedGrossProfit(
                    tabStatus,
                    app,
                    allottedCount,
                    sharePrice,
                  );

                  const rawPan = (app.panNumber || app.dematAccount?.panNumber || '')
                    .trim()
                    .toUpperCase();
                  const cardBucket = resolveAllotmentBucket({
                    effectiveStatus,
                    sharesAllotted: allottedCount || app.sharesAllotted,
                    appStatusCode: app.status?.code,
                    isIpoAllotmentEligible: canCheckAllotmentColumn,
                  });

                  const cardClasses =
                    tabStatus === 'ALLOTMENT'
                      ? getAllotmentCardClasses(cardBucket)
                      : 'bg-white border-slate-200';

                  return (
                    <div
                      key={app.id}
                      onClick={() => setSelectedApp(app)}
                      className={`relative w-full h-[126px] rounded-xl border ${cardClasses} p-3.5 shadow-xs flex flex-col justify-between transition-colors cursor-pointer`}
                    >
                      {/* Top row: Company Name + 3-dot Action Button (No status badge) */}
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedApp(app);
                          }}
                          className="min-w-0 text-sm font-semibold text-slate-900 hover:text-[#0e4b3e] truncate text-left"
                        >
                          {app.ipo?.companyName || '—'}
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <WhatsAppButton
                            application={app}
                            tabStatus={tabStatus}
                            effectiveCheckStatus={effectiveStatus}
                            allottedCount={allottedCount}
                            applicantName={result?.applicantName ?? savedCheck?.applicantName}
                            className="w-7 h-7"
                          />

                          <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuId((prev) => (prev === app.id ? null : app.id));
                              }}
                              aria-label={`Actions for application ${app.referenceNumber}`}
                              className={`p-1 rounded-lg border transition-colors inline-flex items-center justify-center ${
                                isMenuOpen
                                  ? 'bg-[#e8f5ee] border-emerald-300 text-[#0e4b3e]'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {isMenuOpen && (
                            <div className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1 z-40 text-left divide-y divide-slate-100">
                              <div className="py-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    setSelectedApp(app);
                                  }}
                                  className="w-full flex items-center px-3 py-2 text-xs font-medium text-slate-700 hover:bg-emerald-50/60 hover:text-[#0e4b3e]"
                                >
                                  <Eye className="w-3.5 h-3.5 mr-2 text-slate-400" />
                                  <span>View Details</span>
                                </button>
                              </div>

                              {canCheckAllotmentColumn && (
                                <div className="py-0.5">
                                  <button
                                    type="button"
                                    disabled={isChecking || isBulkCheckingAllotment}
                                    onClick={() => {
                                      setActiveMenuId(null);
                                      void handleCheckSingleAllotment(
                                        app,
                                        hasAllotmentRecord || Boolean(rowError),
                                      );
                                    }}
                                    className="w-full flex items-center px-3 py-2 text-xs font-medium text-slate-700 hover:bg-emerald-50/60 hover:text-[#0e4b3e] disabled:opacity-40"
                                  >
                                    <RefreshCw
                                      className={`w-3.5 h-3.5 mr-2 text-slate-400 ${
                                        isChecking ? 'animate-spin' : ''
                                      }`}
                                    />
                                    <span>
                                      {rowError
                                        ? 'Retry Allotment Check'
                                        : hasAllotmentRecord
                                        ? 'Recheck Allotment'
                                        : 'Check Allotment'}
                                    </span>
                                  </button>
                                  {isRegistrarMissing && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveMenuId(null);
                                        setManualAllotmentApp(app);
                                      }}
                                      className="w-full flex items-center px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50/70"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5 mr-2 text-amber-600" />
                                      <span>Add Manual Allotment</span>
                                    </button>
                                  )}
                                </div>
                              )}

                              {canSettle && (
                                <div className="py-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuId(null);
                                      setSettlingApp(app);
                                    }}
                                    className="w-full flex items-center px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50/60"
                                  >
                                    <TrendingUp className="w-3.5 h-3.5 mr-2 text-emerald-600" />
                                    <span>Settle Application</span>
                                  </button>
                                </div>
                              )}

                              {canClose && (
                                <div className="py-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuId(null);
                                      setClosingApp(app);
                                    }}
                                    className="w-full flex items-center px-3 py-2 text-xs font-semibold text-purple-800 hover:bg-purple-50/70"
                                  >
                                    <Archive className="w-3.5 h-3.5 mr-2 text-purple-600" />
                                    <span>Close Application</span>
                                  </button>
                                </div>
                              )}

                              <div className="py-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    setDeletingApp(app);
                                  }}
                                  className="w-full flex items-center px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5 mr-2 text-red-500" />
                                  <span>Delete Application</span>
                                </button>
                              </div>
                            </div>
                          )}
                          </div>
                        </div>
                      </div>

                      {/* Row 2: Demat Holder & Funding Source + Copiable PAN */}
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                        <span className="min-w-0 truncate">
                          <span className="font-medium text-slate-800">
                            {app.dematAccount?.holderName || '—'}
                          </span>
                          {app.fundingSource?.displayLabel && (
                            <span> · {app.fundingSource.displayLabel}</span>
                          )}
                        </span>
                        {rawPan && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleCopyPan(app.id, rawPan);
                            }}
                            title={copiedPanId === app.id ? 'Copied!' : `Copy PAN ${rawPan}`}
                            aria-label={copiedPanId === app.id ? 'PAN copied' : 'Copy PAN'}
                            className={`inline-flex items-center gap-1 shrink-0 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                              copiedPanId === app.id
                                ? 'text-emerald-700'
                                : 'text-slate-700 hover:text-[#0e4b3e]'
                            }`}
                          >
                            <span>{formatPan(rawPan)}</span>
                            {copiedPanId === app.id ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3 text-slate-400" />
                            )}
                          </button>
                        )}
                      </div>

                      {/* Row 3: Category · Lots | Allotted (on Listed) or Gross+Comm (on Settled) */}
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate font-medium text-slate-600">
                          {app.category?.displayName || app.category?.code || 'Retail'} ·{' '}
                          {app.lotsApplied} {app.lotsApplied === 1 ? 'Lot' : 'Lots'}
                        </span>

                        {tabStatus === 'LISTED' && (effectiveStatus === 'ALLOTTED' || allottedCount > 0) && (
                          <span className="shrink-0 font-semibold text-emerald-700">
                            {allottedCount} Shares Alloted
                          </span>
                        )}

                        {tabStatus === 'SETTLED' && (
                          <span className="shrink-0 font-medium text-slate-700 truncate">
                            Gross{' '}
                            <span
                              className={
                                grossVal != null && grossVal < 0
                                  ? 'text-rose-600 font-semibold'
                                  : 'text-emerald-700 font-semibold'
                              }
                            >
                              {grossVal != null
                                ? `${grossVal >= 0 ? '+' : ''}${formatINR(grossVal)}`
                                : '—'}
                            </span>{' '}
                            · Commission {formatINR(commVal)}
                          </span>
                        )}
                      </div>

                      {/* Row 4: Shares · Price | Tab-specific Primary Metric */}
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-slate-800 font-semibold">
                          {app.sharesApplied} shares
                          {sharePrice != null ? ` · ${formatINR(sharePrice)}` : ''}
                        </span>

                        <div className="shrink-0">
                          {tabStatus === 'PENDING' ? (
                            ENABLE_IPO_PREMIUM_DATA && (
                              <span className="text-[11px]">
                                <span className="font-medium text-slate-600">GMP </span>
                                {gmpVal !== null ? (
                                  <span
                                    className={`font-semibold ${
                                      isGmpPositive
                                        ? 'text-emerald-700'
                                        : isGmpNegative
                                        ? 'text-rose-600'
                                        : 'text-slate-700'
                                    }`}
                                  >
                                    ₹{gmpVal}
                                    {gmpPct !== null
                                      ? ` (${gmpPct > 0 ? '+' : ''}${gmpPct.toFixed(0)}%)`
                                      : ''}
                                  </span>
                                ) : (
                                  <span className="font-medium text-slate-400">—</span>
                                )}
                              </span>
                            )
                          ) : tabStatus === 'SETTLED' ||
                            (tabStatus === 'CLOSED' && (app.sharesAllotted || 0) > 0) ? (
                            <span className="text-xs">
                              {netVal != null ? (
                                <>
                                  <span className="font-medium text-slate-600">Net Profit </span>
                                  <span
                                    className={`font-semibold ${
                                      netVal >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                    }`}
                                  >
                                    {netVal >= 0 ? '+' : ''}
                                    {formatINR(netVal)}
                                  </span>
                                </>
                              ) : (
                                <span className="font-semibold text-slate-400">—</span>
                              )}
                            </span>
                          ) : tabStatus === 'CLOSED' ? (
                            <span className="text-[11px] font-semibold text-rose-600">
                              Not Alloted
                            </span>
                          ) : showAllottedShares ? (
                            isChecking ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0e4b3e]">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                <span>Checking</span>
                              </span>
                            ) : rowError ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleCheckSingleAllotment(app, true);
                                }}
                                disabled={isChecking || isBulkCheckingAllotment}
                                className="px-2.5 py-1 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[11px] font-semibold text-rose-700 disabled:opacity-40 transition-colors"
                              >
                                Retry
                              </button>
                            ) : canCheckAllotmentColumn && !hasAllotmentRecord ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleCheckSingleAllotment(app);
                                }}
                                disabled={isChecking || isBulkCheckingAllotment}
                                className="px-2.5 py-1 rounded-md bg-[#0e4b3e] hover:bg-[#0b3b31] text-[11px] font-semibold text-white disabled:opacity-40 transition-colors"
                              >
                                Check Allotment
                              </button>
                            ) : effectiveStatus === 'ALLOTTED' || allottedCount > 0 ? (
                              tabStatus === 'LISTED' ? (
                                ENABLE_IPO_PREMIUM_DATA ? (
                                  isCmpLoading ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                      <span>Gross Profit</span>
                                      <Loader2 className="w-2.5 h-2.5 animate-spin text-slate-400" />
                                    </span>
                                  ) : listedGrossProfit != null ? (
                                    <span className="text-[11px]">
                                      <span className="font-medium text-slate-600">Gross Profit </span>
                                      <span
                                        className={`font-semibold ${
                                          listedGrossProfit.amount >= 0
                                            ? 'text-emerald-700'
                                            : 'text-rose-600'
                                        }`}
                                      >
                                        {listedGrossProfit.amount >= 0 ? '+' : ''}
                                        {formatINR(listedGrossProfit.amount)}
                                        {listedGrossProfit.percentage != null
                                          ? ` (${listedGrossProfit.percentage >= 0 ? '+' : ''}${listedGrossProfit.percentage}%)`
                                          : ''}
                                      </span>
                                    </span>
                                  ) : null
                                ) : null
                              ) : (
                                <span className="font-semibold text-emerald-700">
                                  {allottedCount} Shares Alloted
                                </span>
                              )
                            ) : isNotApplied ? (
                              <span className="text-[11px] font-semibold text-slate-600">
                                Not Applied
                              </span>
                            ) : isRegistrarMissing ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setManualAllotmentApp(app);
                                }}
                                disabled={isChecking || isBulkCheckingAllotment}
                                className="px-2.5 py-1 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[11px] font-semibold text-amber-800 disabled:opacity-40 transition-colors"
                              >
                                Manual Allotment
                              </button>
                            ) : effectiveStatus === 'NOT_DECLARED' ? (
                              <span className="text-[11px] font-medium text-amber-700">
                                Not declared
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-rose-600">
                                Not Alloted
                              </span>
                            )
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Directory Table */}
            <div className="hidden md:block overflow-x-auto min-h-[380px] rounded-lg border border-slate-200">
              <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 whitespace-nowrap">
                <tr>
                  <th className="py-3 px-4">IPO</th>
                  <th className="py-3 px-4">Demat Holder</th>
                  <th className="py-3 px-4">Funding Source</th>
                  <th className="py-3 px-4">Applied Lots / Shares</th>
                  <th className="py-3 px-4">Share Price</th>
                  <th className="py-3 px-4">Commission</th>

                  {showAllottedShares && (
                    <th className="py-3 px-4">
                      <div className="inline-flex items-center gap-1.5">
                        <span>Alloted Shares</span>
                        {canCheckAllotmentColumn && (
                          <button
                            type="button"
                            onClick={() => void handleCheckAllAllotments()}
                            disabled={
                              loading ||
                              isBulkCheckingAllotment ||
                              recheckableAllotmentApps.length === 0
                            }
                            title="Force recheck allotment for all applications one by one"
                            aria-label="Force recheck allotment for all applications"
                            className="p-1 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                isBulkCheckingAllotment ? 'animate-spin text-[#0e4b3e]' : ''
                              }`}
                            />
                          </button>
                        )}
                      </div>
                    </th>
                  )}
                  {showListingPrice && (
                    <th className="py-3 px-4">Listing Price</th>
                  )}
                  {showCurrentPrice && (
                    <th className="py-3 px-4">Current Price</th>
                  )}
                  {showSellPrice && (
                    <th className="py-3 px-4">Sell Price</th>
                  )}
                  {showRealizedProfit && (
                    <th className="py-3 px-4">Realized Profit</th>
                  )}
                  {showNetProfit && (
                    <th className="py-3 px-4">Net Profit</th>
                  )}
                  {showStatus && (
                    <th className="py-3 px-4">Status</th>
                  )}

                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading ? (
                  <tr>
                    <td
                      colSpan={totalColumnCount}
                      className="py-12 text-center text-slate-500"
                    >
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs font-medium text-slate-500">
                          Loading applications...
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : filteredApps.length === 0 ? (
                  <tr>
                    <td
                      colSpan={totalColumnCount}
                      className="py-12 text-center text-slate-400"
                    >
                      No applications found for this status.
                    </td>
                  </tr>
                ) : (
                  filteredApps.map((app) => {
                    const isMenuOpen = activeMenuId === app.id;

                    const sharePrice =
                      app.ipo?.maxPrice != null
                        ? app.ipo.maxPrice
                        : app.appliedAmount && app.sharesApplied
                        ? app.appliedAmount / app.sharesApplied
                        : null;

                    const isChecking = Boolean(checkingAllotmentIds[app.id]);
                    const result = allotmentResults[app.id];
                    const savedCheck = app.allotmentCheck ?? null;
                    const hasAllotmentRecord = Boolean(result || savedCheck);
                    const effectiveStatus = result?.status ?? savedCheck?.status ?? null;
                    const rowError = allotmentErrors[app.id];
                    const allottedCount =
                      effectiveStatus === 'ALLOTTED'
                        ? (result?.sharesAllotted ??
                          savedCheck?.sharesAllotted ??
                          app.sharesAllotted ??
                          0)
                        : !canCheckAllotmentColumn
                          ? (app.sharesAllotted || 0)
                          : 0;
                    const canRecheckRow = canCheckAllotmentColumn;
                    const rowBucket = resolveAllotmentBucket({
                      effectiveStatus,
                      sharesAllotted: allottedCount || app.sharesAllotted,
                      appStatusCode: app.status?.code,
                      isIpoAllotmentEligible: canCheckAllotmentColumn,
                    });

                    const rowClasses =
                      tabStatus === 'ALLOTMENT'
                        ? getAllotmentTableRowClasses(rowBucket)
                        : 'hover:bg-slate-50/60';

                    return (
                      <tr
                        key={app.id}
                        className={`${rowClasses} transition-colors`}
                      >
                        {/* 1. IPO & Reference */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedApp(app)}
                            className="font-semibold text-slate-900 hover:text-[#0e4b3e] transition-colors block text-left cursor-pointer"
                          >
                            {app.ipo?.companyName || '—'}
                          </button>
                        </td>

                        {/* 2. Demat Holder */}
                        <td className="py-3.5 px-4 font-medium text-slate-800 whitespace-nowrap">
                          {app.dematAccount?.holderName || '—'}
                        </td>

                        {/* 3. Funding Source */}
                        <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                          {app.fundingSource?.displayLabel || '—'}
                        </td>

                        {/* 4. Combined Applied Lots / Shares (Category, Lots, Shares) */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-800">
                            {app.lotsApplied}{' '}
                            {app.lotsApplied === 1 ? 'Lot' : 'Lots'} (
                            {app.sharesApplied} shares)
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                            {app.category?.displayName ||
                              app.category?.code ||
                              'Retail'}
                          </div>
                        </td>

                        {/* 5. Share Price (Cut-off / issue price) */}
                        <td className="py-3.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                          {sharePrice != null ? formatINR(sharePrice) : '—'}
                        </td>

                        {/* 6. Commission */}
                        <td className="py-3.5 px-4 text-slate-700 font-medium whitespace-nowrap">
                          {app.commissionRate ? `${app.commissionRate}%` : '0%'}
                        </td>

                        {/* Contextual Column: Alloted Shares / Check Allotment (3 states: Check Allotment button, 0 shares, x shares) */}
                        {showAllottedShares && (
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {(() => {
                              if (rowError) {
                                return (
                                  <div className="space-y-1">
                                    <div className="text-[11px] text-rose-600 font-medium whitespace-normal max-w-[180px]">
                                      {rowError}
                                    </div>
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      onClick={() => void handleCheckSingleAllotment(app, true)}
                                      disabled={isChecking || isBulkCheckingAllotment}
                                      isLoading={isChecking}
                                    >
                                      Retry
                                    </Button>
                                  </div>
                                );
                              }

                              if (canCheckAllotmentColumn && !hasAllotmentRecord) {
                                return (
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => void handleCheckSingleAllotment(app)}
                                    disabled={isChecking || isBulkCheckingAllotment}
                                    isLoading={isChecking}
                                  >
                                    {isChecking ? 'Checking...' : 'Check Allotment'}
                                  </Button>
                                );
                              }

                              if (effectiveStatus === 'ALLOTTED' || allottedCount > 0) {
                                const isRowCmpLoading = Boolean(
                                  app.ipo?.id && cmpLoadingIds[app.ipo.id],
                                );
                                const rowListedGrossProfit = computeListedGrossProfit(
                                  tabStatus,
                                  app,
                                  allottedCount,
                                  sharePrice,
                                );

                                return (
                                  <div className="flex items-center gap-2">
                                    <div>
                                      <div className="font-semibold text-emerald-800">
                                        {allottedCount} shares
                                      </div>
                                      {app.allottedAmount > 0 && (
                                        <div className="text-[11px] text-emerald-700 font-medium">
                                          {formatINR(app.allottedAmount)}
                                        </div>
                                      )}
                                      {tabStatus === 'LISTED' && ENABLE_IPO_PREMIUM_DATA && (
                                        isRowCmpLoading ? (
                                          <div className="inline-flex items-center gap-1 text-[11px] text-slate-500 mt-0.5">
                                            <span>Gross Profit</span>
                                            <Loader2 className="w-2.5 h-2.5 animate-spin text-slate-400" />
                                          </div>
                                        ) : rowListedGrossProfit != null ? (
                                          <div className="text-[11px] mt-0.5">
                                            <span className="font-medium text-slate-600">
                                              Gross Profit:{' '}
                                            </span>
                                            <span
                                              className={`font-semibold ${
                                                rowListedGrossProfit.amount >= 0
                                                  ? 'text-emerald-700'
                                                  : 'text-rose-600'
                                              }`}
                                            >
                                              {rowListedGrossProfit.amount >= 0 ? '+' : ''}
                                              {formatINR(rowListedGrossProfit.amount)}
                                              {rowListedGrossProfit.percentage != null
                                                ? ` (${rowListedGrossProfit.percentage >= 0 ? '+' : ''}${rowListedGrossProfit.percentage}%)`
                                                : ''}
                                            </span>
                                          </div>
                                        ) : null
                                      )}
                                    </div>
                                    {canRecheckRow && (
                                      <button
                                        type="button"
                                        onClick={() => void handleCheckSingleAllotment(app, true)}
                                        disabled={isChecking || isBulkCheckingAllotment}
                                        title="Force recheck allotment"
                                        aria-label="Force recheck allotment"
                                        className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                                      >
                                        <RefreshCw
                                          className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                        />
                                      </button>
                                    )}
                                  </div>
                                );
                              }

                              const isNotApplied =
                                effectiveStatus === 'NOT_APPLIED' ||
                                effectiveStatus === 'NOT_FOUND';
                              const isRegistrarMissing =
                                effectiveStatus === 'NOT_AVAILABLE' ||
                                (effectiveStatus === 'NOT_DECLARED' &&
                                  (app.ipo?.status?.code === 'ALLOTTED' ||
                                    app.ipo?.status?.code === 'LISTED'));

                              if (isNotApplied) {
                                return (
                                  <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                      Not Applied
                                    </span>
                                    {canRecheckRow && (
                                      <button
                                        type="button"
                                        onClick={() => void handleCheckSingleAllotment(app, true)}
                                        disabled={isChecking || isBulkCheckingAllotment}
                                        title="Force recheck allotment"
                                        aria-label="Force recheck allotment"
                                        className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                                      >
                                        <RefreshCw
                                          className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                        />
                                      </button>
                                    )}
                                  </div>
                                );
                              }

                              if (isRegistrarMissing) {
                                return (
                                  <div className="flex items-center gap-2">
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      onClick={() => setManualAllotmentApp(app)}
                                      disabled={isChecking || isBulkCheckingAllotment}
                                    >
                                      Allotment not found. Add manual
                                    </Button>
                                    {canRecheckRow && (
                                      <button
                                        type="button"
                                        onClick={() => void handleCheckSingleAllotment(app, true)}
                                        disabled={isChecking || isBulkCheckingAllotment}
                                        title="Force recheck allotment"
                                        aria-label="Force recheck allotment"
                                        className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                                      >
                                        <RefreshCw
                                          className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                        />
                                      </button>
                                    )}
                                  </div>
                                );
                              }

                              if (effectiveStatus === 'NOT_DECLARED') {
                                return (
                                  <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                      <Clock className="w-3 h-3" />
                                      Not Declared
                                    </span>
                                    {canRecheckRow && (
                                      <button
                                        type="button"
                                        onClick={() => void handleCheckSingleAllotment(app, true)}
                                        disabled={isChecking || isBulkCheckingAllotment}
                                        title="Force recheck allotment"
                                        aria-label="Force recheck allotment"
                                        className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                                      >
                                        <RefreshCw
                                          className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                        />
                                      </button>
                                    )}
                                  </div>
                                );
                              }

                              return (
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-slate-500">
                                    0 shares
                                  </span>
                                  {canRecheckRow && (
                                    <button
                                      type="button"
                                      onClick={() => void handleCheckSingleAllotment(app, true)}
                                      disabled={isChecking || isBulkCheckingAllotment}
                                      title="Force recheck allotment"
                                      aria-label="Force recheck allotment"
                                      className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                                    >
                                      <RefreshCw
                                        className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                      />
                                    </button>
                                  )}
                                </div>
                              );
                            })()}
                          </td>
                        )}

                        {/* Contextual Column: Listing Price */}
                        {showListingPrice && (
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {app.ipo?.listingPrice != null ? (
                              <div>
                                <div className="font-semibold text-slate-900">
                                  {formatINR(app.ipo.listingPrice)}
                                </div>
                                {app.ipo?.listingPercentage != null && (
                                  <div className="text-[11px] font-medium text-emerald-700">
                                    +{app.ipo.listingPercentage.toFixed(2)}%
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">
                                {app.ipo?.listingDate
                                  ? formatDate(app.ipo.listingDate)
                                  : '—'}
                              </span>
                            )}
                          </td>
                        )}

                        {/* Contextual Column: Current Price */}
                        {showCurrentPrice && (
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {app.ipo?.id && cmpLoadingIds[app.ipo.id] ? (
                              <span className="inline-flex items-center gap-1.5 text-slate-400 text-[11px]">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Fetching...</span>
                              </span>
                            ) : app.ipo?.currentPrice != null ? (
                              <div>
                                <div className="font-semibold text-slate-900">
                                  {formatINR(app.ipo.currentPrice)}
                                </div>
                                {app.ipo?.currentPercentage != null && (
                                  <div
                                    className={`text-[11px] font-medium ${
                                      app.ipo.currentPercentage >= 0
                                        ? 'text-emerald-700'
                                        : 'text-rose-600'
                                    }`}
                                  >
                                    {app.ipo.currentPercentage >= 0 ? '+' : ''}
                                    {app.ipo.currentPercentage.toFixed(2)}%
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        )}

                        {/* Contextual Column: Sell Price */}
                        {showSellPrice && (
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {app.salePrice != null ? (
                              <div>
                                <div className="font-semibold text-slate-900">
                                  {formatINR(app.salePrice)}
                                </div>
                                {app.saleDate && (
                                  <div className="text-[11px] text-slate-400 font-medium">
                                    {formatDate(app.saleDate)}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        )}

                        {/* Contextual Column: Realized Profit (Gross profit) */}
                        {showRealizedProfit && (
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {app.grossProfit != null ? (
                              <div
                                className={`font-semibold ${
                                  app.grossProfit >= 0
                                    ? 'text-emerald-700'
                                    : 'text-rose-600'
                                }`}
                              >
                                {app.grossProfit >= 0 ? '+' : ''}
                                {formatINR(app.grossProfit)}
                              </div>
                            ) : app.netProfit != null ? (
                              <div
                                className={`font-semibold ${
                                  app.netProfit >= 0
                                    ? 'text-emerald-700'
                                    : 'text-rose-600'
                                }`}
                              >
                                {app.netProfit >= 0 ? '+' : ''}
                                {formatINR(app.netProfit)}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        )}

                        {/* Contextual Column: Net Profit (Post-commission with ROI) */}
                        {showNetProfit && (
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {app.netProfit != null ? (
                              <div>
                                <div
                                  className={`font-semibold ${
                                    app.netProfit >= 0
                                      ? 'text-emerald-700'
                                      : 'text-rose-600'
                                  }`}
                                >
                                  {app.netProfit >= 0 ? '+' : ''}
                                  {formatINR(app.netProfit)}
                                </div>
                                {app.roiPercentage != null && (
                                  <div className="text-[11px] text-slate-500 font-medium">
                                    {app.roiPercentage >= 0 ? '+' : ''}
                                    {app.roiPercentage.toFixed(2)}% ROI
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        )}

                        {/* Contextual Column: Status (Visible on ALL view) */}
                        {showStatus && (
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {app.status?.code === 'CLOSED' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-purple-800 border border-purple-200">
                                Closed
                              </span>
                            ) : app.status?.code === 'SETTLED' || app.settlementStatus?.code === 'SETTLED' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                Settled
                              </span>
                            ) : app.status?.code === 'LISTED' || app.ipo?.status?.code === 'LISTED' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                Listed
                              </span>
                            ) : app.status?.code === 'ALLOTMENT' || app.status?.code === 'ALLOTTED' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200">
                                {(app.sharesAllotted || 0) > 0 ? 'Alloted' : 'Not Alloted'}
                              </span>
                            ) : app.status?.code === 'PARTIALLY_ALLOTTED' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                Partial
                              </span>
                            ) : app.status?.code === 'NOT_ALLOTTED' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                Not Allotted
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                                Pending
                              </span>
                            )}
                          </td>
                        )}

                        {/* Action Column (WhatsApp quick action + Three-dots menu) */}
                        <td className="py-3.5 px-4 text-right relative whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <WhatsAppButton
                              application={app}
                              tabStatus={tabStatus}
                              effectiveCheckStatus={effectiveStatus}
                              allottedCount={allottedCount}
                              applicantName={result?.applicantName ?? savedCheck?.applicantName}
                              className="p-1.5"
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuId((prev) =>
                                  prev === app.id ? null : app.id
                                );
                              }}
                              className={`p-1.5 rounded-lg border transition-colors inline-flex items-center justify-center ${
                                isMenuOpen
                                  ? 'bg-[#e8f5ee] border-emerald-300 text-[#0e4b3e]'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                              }`}
                              aria-label={`Actions for application ${app.referenceNumber}`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Action Dropdown Menu */}
                          {isMenuOpen && (
                            <div className="absolute right-4 mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1 z-40 text-left animate-in fade-in zoom-in-95 duration-100 divide-y divide-slate-100">
                              <div className="py-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    setSelectedApp(app);
                                  }}
                                  className="w-full flex items-center px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-emerald-50/60 hover:text-[#0e4b3e] transition-colors cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 mr-2 text-slate-400" />
                                  <span>View Details</span>
                                </button>
                              </div>

                              {/* Settle Application: Available for Listed applications only (never in Alloted / Not Alloted or Pending) */}
                              {tabStatus !== 'ALLOTMENT' &&
                                app.status?.code !== 'ALLOTMENT' &&
                                app.status?.code !== 'ALLOTTED' &&
                                (app.status?.code === 'LISTED' ||
                                  app.ipo?.status?.code === 'LISTED' ||
                                  tabStatus === 'LISTED') &&
                                app.status?.code !== 'SETTLED' &&
                                app.settlementStatus?.code !== 'SETTLED' &&
                                app.status?.code !== 'CLOSED' &&
                                (app.sharesAllotted || 0) > 0 &&
                                app.salePrice === null && (
                                <div className="py-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuId(null);
                                      setSettlingApp(app);
                                    }}
                                    className="w-full flex items-center px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50/60 hover:text-[#0e4b3e] transition-colors cursor-pointer"
                                  >
                                    <TrendingUp className="w-3.5 h-3.5 mr-2 text-emerald-600" />
                                    <span>Settle Application</span>
                                  </button>
                                </div>
                              )}

                              {/* Close Application: Available in "Settled" status only */}
                              {(app.status?.code === 'SETTLED' ||
                                app.settlementStatus?.code === 'SETTLED' ||
                                tabStatus === 'SETTLED') &&
                                app.status?.code !== 'CLOSED' && (
                                <div className="py-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuId(null);
                                      setClosingApp(app);
                                    }}
                                    className="w-full flex items-center px-3.5 py-2 text-xs font-semibold text-purple-800 hover:bg-purple-50/70 hover:text-purple-950 transition-colors cursor-pointer"
                                  >
                                    <Archive className="w-3.5 h-3.5 mr-2 text-purple-600" />
                                    <span>Close Application</span>
                                  </button>
                                </div>
                              )}

                              <div className="py-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    setDeletingApp(app);
                                  }}
                                  className="w-full flex items-center px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5 mr-2 text-red-500" />
                                  <span>Delete Application</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
                  </div>

          {/* Pagination Bar with Page Size Selection (pinned at bottom on mobile even when empty) */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-xs text-slate-500 pt-3 border-t border-slate-100 mt-auto">
            {/* Showing Count + Page Size Dropdown */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
              <span>
                {searchQuery.trim()
                  ? `Showing ${filteredApps.length} matching records`
                  : `Showing ${startIdx}–${endIdx} of ${totalCount} records`}
              </span>

              {/* Page Size Selector */}
              <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                <span className="text-slate-500">Show:</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Records per page"
                  className="h-7 px-2 text-xs font-semibold bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 cursor-pointer shadow-2xs"
                >
                  <option value={10}>10 per page</option>
                  <option value={20}>20 per page</option>
                  <option value={50}>50 per page</option>
                  <option value={100}>100 per page</option>
                </select>
              </div>
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={activePage <= 1 || loading}
                className="px-3 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:text-slate-300 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - activePage) <= 1)
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1];
                  const showEllipsis = prev && p - prev > 1;

                  return (
                    <React.Fragment key={p}>
                      {showEllipsis && <span className="px-1 text-slate-400">...</span>}
                      <button
                        type="button"
                        onClick={() => setPage(p)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded border transition-colors ${
                          activePage === p
                            ? 'bg-[#e8f5ee] text-[#0e4b3e] border-emerald-300 font-bold'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {p}
                      </button>
                    </React.Fragment>
                  );
                })}

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={activePage >= totalPages || loading}
                className="px-3 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:text-slate-300 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          </div>
                </div>
              );
            }}
          />
        </CardContent>
      </Card>

      {/* Upper-right Pop-up Toast */}
      <Toast
        isOpen={toast.isOpen}
        onClose={() => setToast((prev) => ({ ...prev, isOpen: false }))}
        variant={toast.variant}
        title={toast.title}
        message={toast.message}
        duration={4000}
      />

      {/* Application Detail Modal with 3 Categories & 18 Values */}
      <ApplicationDetailModal
        isOpen={selectedApp !== null}
        application={
          selectedApp
            ? activeTabData.filteredApps.find((a) => a.id === selectedApp.id) || selectedApp
            : null
        }
        onClose={() => setSelectedApp(null)}
        onDelete={(app) => {
          setSelectedApp(null);
          setDeletingApp(app);
        }}
        onAllotmentUpdated={() => {
          void refreshApplications();
          void fetchApplicationsByStatus(statusFilter, page, ipoFilter);
        }}
      />

      {/* Delete Application Confirmation Modal */}
      <DeleteApplicationModal
        isOpen={deletingApp !== null}
        application={deletingApp}
        onClose={() => setDeletingApp(null)}
        onSuccess={(deletedId) => {
          setAllotmentResults((prev) => {
            const next = { ...prev };
            delete next[deletedId];
            return next;
          });
          setAllotmentErrors((prev) => {
            const next = { ...prev };
            delete next[deletedId];
            return next;
          });
          setToast({
            isOpen: true,
            variant: 'success',
            title: 'Application Deleted',
            message: 'Application and all related records have been permanently deleted.',
          });
          fetchApplicationsByStatus(statusFilter, page, ipoFilter);
          refreshApplications();
          refreshDematAccounts();
          refreshFundingSources();
        }}
      />

      {/* Settle Application Modal */}
      <SettleApplicationModal
        isOpen={settlingApp !== null}
        application={settlingApp}
        onClose={() => setSettlingApp(null)}
        onSuccess={() => {
          setToast({
            isOpen: true,
            variant: 'success',
            title: 'Application Settled',
            message: 'Sale price recorded and application marked as Settled.',
          });
          fetchApplicationsByStatus(statusFilter, page, ipoFilter);
          refreshApplications();
        }}
      />

      {/* Close Application Confirmation Modal */}
      <CloseApplicationModal
        isOpen={closingApp !== null}
        application={closingApp}
        onClose={() => setClosingApp(null)}
        onSuccess={() => {
          setToast({
            isOpen: true,
            variant: 'success',
            title: 'Application Closed',
            message: 'Application has been successfully closed and marked as archived.',
          });
          fetchApplicationsByStatus(statusFilter, page, ipoFilter);
          refreshApplications();
        }}
      />

      {/* Manual Allotment Entry Modal */}
      <ManualAllotmentModal
        isOpen={manualAllotmentApp !== null}
        application={manualAllotmentApp}
        onClose={() => setManualAllotmentApp(null)}
        onSuccess={(updatedApp) => {
          if (updatedApp?.id) {
            setAllotmentResults((prev) => {
              const next = { ...prev };
              delete next[updatedApp.id];
              return next;
            });
            setAllotmentErrors((prev) => {
              const next = { ...prev };
              delete next[updatedApp.id];
              return next;
            });
          }
          const newStatusCode = updatedApp?.status?.code;
          setToast({
            isOpen: true,
            variant: 'success',
            title: 'Allotment Saved',
            message:
              newStatusCode === 'LISTED'
                ? 'Allotted shares saved and application moved to Listed.'
                : newStatusCode === 'CLOSED'
                ? '0 allotted shares saved and application moved to Closed.'
                : 'Allotted shares saved successfully.',
          });
          fetchApplicationsByStatus(statusFilter, page, ipoFilter);
          refreshApplications();
        }}
      />
    </div>
  );
};

export default ApplicationsPage;
