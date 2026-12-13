import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import {
  Search,
  MoreVertical,
  Eye,
  FileText,
  CheckCircle2,
  X,
  Loader2,
} from 'lucide-react';
import { ipoApi, type ApiError } from '@/services/api';
import { ENABLE_IPO_PREMIUM_DATA } from '@/config/features';
import type { IPO } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { StatusTabBar, SwipeTabPager, type StatusTabOption } from '@/components/ui/StatusTabBar';
import { Toast } from '@/components/ui/Toast';
import { CheckAllotmentModal } from '@/components/ipos/CheckAllotmentModal';
import { formatCurrency } from '@/utils/formatters';

const IPO_STATUS_TABS: StatusTabOption[] = [
  { value: 'OPEN', label: 'Open' },
  { value: 'UPCOMING', label: 'Upcoming' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'ALLOTTED', label: 'Allotted' },
  { value: 'LISTED', label: 'Listed' },
];

// In-memory filter state preservation across component unmounts (zero browser persistent storage)
export interface IpoFilterState {
  status: string;
  segment: 'ALL' | 'MAIN_BOARD' | 'SME';
  search: string;
  page: number;
  limit: number;
}

let preservedIpoFilters: IpoFilterState = {
  status: 'OPEN',
  segment: 'ALL',
  search: '',
  page: 1,
  limit: 20,
};

export function getPreservedIpoUrl(): string {
  const params = new URLSearchParams();
  if (preservedIpoFilters.status) {
    params.set('status', preservedIpoFilters.status);
  }
  if (preservedIpoFilters.segment && preservedIpoFilters.segment !== 'ALL') {
    params.set('segment', preservedIpoFilters.segment);
  }
  if (preservedIpoFilters.search && preservedIpoFilters.search.trim()) {
    params.set('search', preservedIpoFilters.search.trim());
  }
  if (preservedIpoFilters.page && preservedIpoFilters.page > 1) {
    params.set('page', String(preservedIpoFilters.page));
  }
  if (preservedIpoFilters.limit && preservedIpoFilters.limit !== 20) {
    params.set('limit', String(preservedIpoFilters.limit));
  }
  const qs = params.toString();
  return qs ? `/ipos?${qs}` : '/ipos';
}

export const IposPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  // Read initial filters from URL search params (first priority) or in-memory cache (second priority)
  const getInitialFilters = (): IpoFilterState => {
    const urlStatus = searchParams.get('status');
    const urlSegment = searchParams.get('segment');
    const urlSearch = searchParams.get('search');
    const urlPage = searchParams.get('page');
    const urlLimit = searchParams.get('limit');

    const status = urlStatus || preservedIpoFilters.status || 'OPEN';
    const segment = (urlSegment as 'ALL' | 'MAIN_BOARD' | 'SME') || preservedIpoFilters.segment || 'ALL';
    const search = urlSearch !== null ? urlSearch : (preservedIpoFilters.search || '');
    const pageNum = urlPage ? parseInt(urlPage, 10) : (preservedIpoFilters.page || 1);
    const limitNum = urlLimit ? parseInt(urlLimit, 10) : (preservedIpoFilters.limit || 20);

    return {
      status,
      segment: ['ALL', 'MAIN_BOARD', 'SME'].includes(segment) ? segment : 'ALL',
      search,
      page: isNaN(pageNum) || pageNum < 1 ? 1 : pageNum,
      limit: isNaN(limitNum) || limitNum < 1 ? 20 : limitNum,
    };
  };

  const initial = getInitialFilters();

  // Per-status IPO Cache (enables side-by-side parallel swiping with instant neighbor previews)
  const [iposByStatus, setIposByStatus] = useState<
    Record<
      string,
      {
        ipos: IPO[];
        total: number;
        totalPages: number;
        loaded: boolean;
        loading: boolean;
        filterSig: string;
      }
    >
  >({});
  const iposByStatusRef = useRef(iposByStatus);
  iposByStatusRef.current = iposByStatus;
  const [cmpLoadingIds, setCmpLoadingIds] = useState<Record<number, boolean>>({});
  const cmpRequestVersionRef = useRef(0);

  // Pagination State (Default limit: 20 as requested)
  const [page, setPage] = useState<number>(initial.page);
  const [limit, setLimit] = useState<number>(initial.limit);

  // Filter State (Default status: 'OPEN' as requested, NO 'ALL' option)
  const [searchQuery, setSearchQuery] = useState<string>(initial.search);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initial.search);
  const [segmentFilter, setSegmentFilter] = useState<'ALL' | 'MAIN_BOARD' | 'SME'>(initial.segment);
  const [statusFilter, setStatusFilter] = useState<string>(initial.status);

  // Track initial mount to prevent search debouncer from resetting restored page number
  const isInitialMount = useRef(true);

  // Action Menu State (Three-dots dropdown) & Check Allotment Modal
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const [allotmentModalIpo, setAllotmentModalIpo] = useState<IPO | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  // Upper-right Pop-up Toast for Backend Error Notifications
  const [toast, setToast] = useState<{
    isOpen: boolean;
    variant: 'error' | 'success';
    title?: string;
    message: string;
  }>({
    isOpen: false,
    variant: 'error',
    message: '',
  });

  // Debounce search input by 350ms (avoid resetting page on initial mount)
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 350);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Sync state if URL search parameters change externally (e.g., browser back/forward)
  useEffect(() => {
    const urlStatus = searchParams.get('status');
    const urlSegment = searchParams.get('segment');
    const urlSearch = searchParams.get('search');
    const urlPage = searchParams.get('page');
    const urlLimit = searchParams.get('limit');

    if (urlStatus && urlStatus !== statusFilter) {
      setStatusFilter(urlStatus);
    }
    if (urlSegment && ['ALL', 'MAIN_BOARD', 'SME'].includes(urlSegment) && urlSegment !== segmentFilter) {
      setSegmentFilter(urlSegment as 'ALL' | 'MAIN_BOARD' | 'SME');
    }
    const targetSearch = urlSearch ?? '';
    if (targetSearch !== debouncedSearch) {
      setSearchQuery(targetSearch);
      setDebouncedSearch(targetSearch);
    }
    if (urlPage) {
      const p = parseInt(urlPage, 10);
      if (!isNaN(p) && p !== page) setPage(p);
    }
    if (urlLimit) {
      const l = parseInt(urlLimit, 10);
      if (!isNaN(l) && l !== limit) setLimit(l);
    }
  }, [searchParams]);

  // Sync current filter state to URL query parameters and in-memory cache
  useEffect(() => {
    preservedIpoFilters = {
      status: statusFilter,
      segment: segmentFilter,
      search: debouncedSearch,
      page,
      limit,
    };

    const params = new URLSearchParams();
    if (statusFilter) {
      params.set('status', statusFilter);
    }
    if (segmentFilter && segmentFilter !== 'ALL') {
      params.set('segment', segmentFilter);
    }
    if (debouncedSearch && debouncedSearch.trim()) {
      params.set('search', debouncedSearch.trim());
    }
    if (page > 1) {
      params.set('page', String(page));
    }
    if (limit !== 20) {
      params.set('limit', String(limit));
    }

    const newQuery = params.toString();
    const currentQuery = location.search.replace(/^\?/, '');
    if (newQuery !== currentQuery) {
      setSearchParams(params, { replace: true });
    }
  }, [statusFilter, segmentFilter, debouncedSearch, page, limit, location.search, setSearchParams]);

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

  // Trigger one non-blocking batch CMP request for the current paginated LISTED IPOs
  const fetchPaginatedBatchCmp = useCallback(async (pageIpos: IPO[]) => {
    if (!ENABLE_IPO_PREMIUM_DATA) {
      setCmpLoadingIds({});
      return;
    }
    const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const listedIpos = pageIpos.filter((i) => i.status?.code === 'LISTED');
    if (listedIpos.length === 0) {
      setCmpLoadingIds({});
      return;
    }

    const staleIds = listedIpos
      .filter((i) => {
        const ts = i.currentPriceFetchedAt ? Date.parse(i.currentPriceFetchedAt) : NaN;
        return Number.isNaN(ts) || nowMs - ts > TWO_HOURS_MS;
      })
      .map((i) => i.id);

    if (staleIds.length === 0) {
      setCmpLoadingIds({});
      return;
    }

    const reqVersion = ++cmpRequestVersionRef.current;
    setCmpLoadingIds(() => {
      const next: Record<number, boolean> = {};
      for (const id of staleIds) next[id] = true;
      return next;
    });

    try {
      const batchRes = await ipoApi.getBatchIpoCurrentPrices(staleIds);
      if (cmpRequestVersionRef.current !== reqVersion) return;

      if (batchRes?.success && batchRes.data?.items) {
        const byId = new Map(batchRes.data.items.map((item) => [item.id, item]));
        setIposByStatus((prev) => {
          const listedEntry = prev.LISTED;
          if (!listedEntry) return prev;
          return {
            ...prev,
            LISTED: {
              ...listedEntry,
              ipos: listedEntry.ipos.map((row) => {
                const updated = byId.get(row.id);
                if (!updated) return row;
                return {
                  ...row,
                  currentPrice: updated.currentPrice,
                  currentPercentage: updated.currentPercentage,
                  currentPriceFetchedAt: updated.currentPriceFetchedAt,
                };
              }),
            },
          };
        });
      }
    } catch (cmpErr) {
      console.warn('Non-blocking batch CMP fetch notice:', cmpErr);
    } finally {
      if (cmpRequestVersionRef.current === reqVersion) {
        setCmpLoadingIds({});
      }
    }
  }, []);

  const currentFilterSig = `${segmentFilter}|${debouncedSearch.trim()}|${limit}`;
  const filterSigRef = useRef(currentFilterSig);
  filterSigRef.current = currentFilterSig;

  // Fetch a specific IPO status tab and keep per-status cache updated
  const fetchIpoTab = useCallback(
    async (targetStatus: string, targetPage: number, isPrefetch = false) => {
      const requestSig = `${segmentFilter}|${debouncedSearch.trim()}|${limit}`;
      const existing = iposByStatusRef.current[targetStatus];

      if (isPrefetch && existing?.loaded && existing.filterSig === requestSig) {
        return;
      }

      setIposByStatus((prev) => {
        const cur = prev[targetStatus];
        const keepOld = cur && cur.filterSig === requestSig && cur.loaded;
        return {
          ...prev,
          [targetStatus]: {
            ipos: keepOld ? cur.ipos : [],
            total: keepOld ? cur.total : 0,
            totalPages: keepOld ? cur.totalPages : 1,
            loaded: Boolean(keepOld),
            loading: !keepOld || !isPrefetch,
            filterSig: requestSig,
          },
        };
      });

      try {
        const response = await ipoApi.getIpos({
          page: targetPage,
          limit,
          search: debouncedSearch.trim() || undefined,
          ipoType: segmentFilter !== 'ALL' ? segmentFilter : undefined,
          status: targetStatus,
        });

        if (filterSigRef.current !== requestSig) return;

        if (response && response.success && response.data) {
          const rawIpos = response.data.ipos || [];
          setIposByStatus((prev) => ({
            ...prev,
            [targetStatus]: {
              ipos: rawIpos,
              total: response.data.total ?? rawIpos.length,
              totalPages: response.data.totalPages ?? 1,
              loaded: true,
              loading: false,
              filterSig: requestSig,
            },
          }));
          if (!isPrefetch || targetStatus === 'LISTED') {
            void fetchPaginatedBatchCmp(rawIpos);
          }
        }
      } catch (err: any) {
        if (isPrefetch) return;
        console.error('Failed to fetch IPOs from backend:', err);
        const apiError = err as ApiError;
        setToast({
          isOpen: true,
          variant: 'error',
          title: 'Failed to load IPOs',
          message:
            apiError.message ||
            'Unable to connect to the backend server. Please verify the API is running.',
        });
      } finally {
        if (filterSigRef.current === requestSig) {
          setIposByStatus((prev) => {
            const cur = prev[targetStatus];
            if (!cur) return prev;
            return {
              ...prev,
              [targetStatus]: {
                ...cur,
                loading: false,
              },
            };
          });
        }
      }
    },
    [limit, debouncedSearch, segmentFilter, fetchPaginatedBatchCmp],
  );

  // Re-fetch active status tab and warm immediate neighbors so swipe slides show live pages
  useEffect(() => {
    void fetchIpoTab(statusFilter, page, false);

    const activeIdx = IPO_STATUS_TABS.findIndex((t) => t.value === statusFilter);
    if (activeIdx !== -1) {
      const prevTab = IPO_STATUS_TABS[activeIdx - 1];
      const nextTab = IPO_STATUS_TABS[activeIdx + 1];
      if (prevTab) void fetchIpoTab(prevTab.value, 1, true);
      if (nextTab) void fetchIpoTab(nextTab.value, 1, true);
    }
  }, [statusFilter, page, fetchIpoTab]);

  const [showMobileSearch, setShowMobileSearch] = useState(false);

  const handleStatusChange = (nextStatus: string) => {
    if (nextStatus === statusFilter) return;
    setStatusFilter(nextStatus);
    setPage(1);
    setActiveMenuId(null);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setSegmentFilter('ALL');
    setPage(1);
    setLimit(20);
    setShowMobileSearch(false);
    preservedIpoFilters = {
      status: statusFilter,
      segment: 'ALL',
      search: '',
      page: 1,
      limit: 20,
    };
  };

  const formatShortDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Upper-right Pop-up Toast */}
      <Toast
        isOpen={toast.isOpen}
        onClose={() => setToast((prev) => ({ ...prev, isOpen: false }))}
        variant={toast.variant}
        title={toast.title}
        message={toast.message}
      />

      {/* Top Header - No Top boxes (StatCards) and No Refresh button */}
      <PageHeader
        title="IPOs"
        description="Track upcoming issues, bidding windows and allotment dates in one place."
      />

      {/* Main Table Card - Outer box removed on mobile so cards span full width */}
      <Card className="bg-transparent border-0 shadow-none md:bg-white md:border md:border-surface-border md:shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <CardContent className="p-0 md:p-6 space-y-4 md:space-y-5">
          {/* Mobile Compact Toolbar */}
          <div className="md:hidden space-y-3">
            {/* Segment Switcher + Search Icon Button */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center p-0.5 bg-slate-100/90 rounded-lg border border-slate-200/80 shadow-xs overflow-x-auto no-scrollbar">
                {[
                  { value: 'ALL', label: 'All' },
                  { value: 'MAIN_BOARD', label: 'Mainboard' },
                  { value: 'SME', label: 'SME' },
                ].map((seg) => {
                  const isSelected = segmentFilter === seg.value;
                  return (
                    <button
                      key={seg.value}
                      type="button"
                      onClick={() => {
                        setSegmentFilter(seg.value as any);
                        setPage(1);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap shrink-0 transition-all duration-150 ${
                        isSelected
                          ? 'bg-white text-[#0e4b3e] shadow-xs border border-emerald-100 font-bold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {seg.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowMobileSearch((prev) => !prev)}
                aria-label="Toggle search"
                className={`p-2.5 rounded-xl border shrink-0 transition-colors ${
                  showMobileSearch || searchQuery
                    ? 'bg-[#e8f5ee] border-emerald-300 text-[#0e4b3e]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Search className="w-4 h-4" />
              </button>
            </div>

            {(showMobileSearch || searchQuery) && (
              <div className="relative animate-section-enter">
                <Input
                  placeholder="Search by company or symbol"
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

          {/* Controls Row: Search + Modern Segment Selector (Desktop) */}
          <div className="hidden md:flex md:flex-row md:items-end justify-between gap-4">
            {/* Search Input */}
            <div className="w-full md:max-w-md">
              <Input
                label="Search issues"
                placeholder="Search by company or symbol"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                prefixIcon={<Search className="w-4 h-4 text-slate-400" />}
              />
            </div>

            {/* Modern Segment Selector & Optional Reset */}
            <div className="flex items-end gap-4">
              {(searchQuery || segmentFilter !== 'ALL' || page > 1 || limit !== 20) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium transition-colors pb-2.5"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-slate-700">Exchange segment</span>
                <div className="inline-flex items-center p-1 bg-slate-100/90 rounded-xl border border-slate-200/80 shadow-xs">
                  {[
                    { value: 'ALL', label: 'All' },
                    { value: 'MAIN_BOARD', label: 'Mainboard' },
                    { value: 'SME', label: 'SME' },
                  ].map((seg) => {
                    const isSelected = segmentFilter === seg.value;
                    return (
                      <button
                        key={seg.value}
                        type="button"
                        onClick={() => {
                          setSegmentFilter(seg.value as any);
                          setPage(1);
                        }}
                        className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 ${
                          isSelected
                            ? 'bg-white text-[#0e4b3e] shadow-xs border border-emerald-100 font-bold'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
                        }`}
                      >
                        {seg.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Topbar Status Section Switcher (Below Segment & Search Row) */}
          <StatusTabBar
            options={IPO_STATUS_TABS}
            value={statusFilter}
            onChange={handleStatusChange}
          />

          <SwipeTabPager
            options={IPO_STATUS_TABS}
            value={statusFilter}
            onChange={handleStatusChange}
            containerRef={menuContainerRef}
            className="min-h-[calc(100dvh-16.5rem)] md:min-h-0"
            renderPane={(tabStatus, { isActive }) => {
              const tabEntry = iposByStatus[tabStatus];
              const hasFreshSig = tabEntry?.filterSig === currentFilterSig;
              const ipos = hasFreshSig ? tabEntry.ipos : [];
              const total = hasFreshSig ? tabEntry.total : 0;
              const totalPages = hasFreshSig ? tabEntry.totalPages : 1;
              const loading = !tabEntry || !hasFreshSig || (tabEntry.loading && !tabEntry.loaded);
              const activePage = isActive ? page : 1;
              const startIdx = total === 0 ? 0 : (activePage - 1) * limit + 1;
              const endIdx = Math.min(activePage * limit, total);

              return (
                <div className="min-h-[calc(100dvh-16.5rem)] md:min-h-0 flex flex-col justify-between gap-4">
                  <div className="space-y-4 md:space-y-5">

          {/* Mobile Card List (Single-Column Full Width) */}
          <div className="md:hidden space-y-3">
            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                <div className="flex flex-col items-center gap-2 text-slate-500 text-xs">
                  <Loader2 className="w-5 h-5 animate-spin text-[#0e4b3e]" />
                  <span>Loading IPOs...</span>
                </div>
              </div>
            ) : ipos.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                <div className="flex flex-col items-center gap-2 text-slate-400">
                  <Search className="w-7 h-7 stroke-1.5" />
                  <p className="text-sm font-medium text-slate-600">No IPOs found</p>
                  <p className="text-xs text-slate-400">
                    {searchQuery || segmentFilter !== 'ALL'
                      ? 'Try adjusting your search or filter criteria.'
                      : 'No issues currently available under this status.'}
                  </p>
                  {(searchQuery || segmentFilter !== 'ALL') && (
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
              ipos.map((ipo) => {
                const segmentLabel =
                  ipo.ipoType?.code === 'MAIN_BOARD'
                    ? 'Mainboard'
                    : ipo.ipoType?.code === 'SME'
                    ? 'SME'
                    : ipo.ipoType?.displayName || '';
                const isUpcomingOpenClosed =
                  tabStatus === 'UPCOMING' ||
                  tabStatus === 'OPEN' ||
                  tabStatus === 'CLOSED';
                const canApply = ipo.status?.code === 'OPEN' || tabStatus === 'OPEN';
                const canCheckAllotment =
                  ipo.status?.code === 'ALLOTTED' ||
                  ipo.status?.code === 'LISTED' ||
                  tabStatus === 'ALLOTTED' ||
                  tabStatus === 'LISTED';

                const gmpVal =
                  ipo.gmpPrice !== null && ipo.gmpPrice !== undefined
                    ? Number(ipo.gmpPrice)
                    : null;
                const gmpPct =
                  ipo.gmpPercentage !== null && ipo.gmpPercentage !== undefined
                    ? Number(ipo.gmpPercentage)
                    : null;
                const isGmpPositive =
                  (gmpPct !== null && gmpPct > 0) || (gmpVal !== null && gmpVal > 0);
                const isGmpNegative =
                  (gmpPct !== null && gmpPct < 0) || (gmpVal !== null && gmpVal < 0);

                const listPriceVal =
                  ipo.listingPrice !== null && ipo.listingPrice !== undefined
                    ? Number(ipo.listingPrice)
                    : null;
                const listPctVal =
                  listPriceVal !== null
                    ? ipo.listingPercentage !== null && ipo.listingPercentage !== undefined
                      ? Number(ipo.listingPercentage)
                      : ipo.maxPrice > 0
                      ? ((listPriceVal - ipo.maxPrice) / ipo.maxPrice) * 100
                      : null
                    : null;

                const cmpPriceVal =
                  ipo.currentPrice !== null && ipo.currentPrice !== undefined
                    ? Number(ipo.currentPrice)
                    : null;
                const cmpPctVal =
                  cmpPriceVal !== null
                    ? ipo.currentPercentage !== null && ipo.currentPercentage !== undefined
                      ? Number(ipo.currentPercentage)
                      : ipo.maxPrice > 0
                      ? ((cmpPriceVal - ipo.maxPrice) / ipo.maxPrice) * 100
                      : null
                    : null;

                const isMenuOpen = activeMenuId === ipo.id;

                return (
                  <div
                    key={ipo.id}
                    className="relative w-full h-[112px] rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs flex flex-col justify-between"
                  >
                    {/* Header: Company Name + Segment + 3-dot Menu */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-2">
                        <Link
                          to={`/ipos/${ipo.id}`}
                          state={{ from: `${location.pathname}${location.search}` }}
                          className="text-sm font-semibold text-slate-900 hover:text-[#0e4b3e] truncate"
                        >
                          {ipo.companyName}
                        </Link>
                        {segmentFilter === 'ALL' && segmentLabel && (
                          <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            {segmentLabel}
                          </span>
                        )}
                      </div>

                      <div className="relative shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenuId((prev) => (prev === ipo.id ? null : ipo.id));
                          }}
                          aria-label={`Actions for ${ipo.companyName}`}
                          className={`p-1 rounded-lg border transition-colors inline-flex items-center justify-center ${
                            isMenuOpen
                              ? 'bg-[#e8f5ee] border-emerald-300 text-[#0e4b3e]'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {isMenuOpen && (
                          <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1 z-40 text-left divide-y divide-slate-100">
                            <div className="py-0.5">
                              <Link
                                to={`/ipos/${ipo.id}`}
                                state={{ from: `${location.pathname}${location.search}` }}
                                onClick={() => setActiveMenuId(null)}
                                className="flex items-center px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Eye className="w-3.5 h-3.5 mr-2 text-slate-400" />
                                <span>View Details</span>
                              </Link>
                            </div>
                            {canApply && (
                              <div className="py-0.5">
                                <Link
                                  to={`/applications/new?ipo=${ipo.id}`}
                                  onClick={() => setActiveMenuId(null)}
                                  className="flex items-center px-3 py-2 text-xs font-semibold text-[#0e4b3e] hover:bg-emerald-50/60"
                                >
                                  <FileText className="w-3.5 h-3.5 mr-2 text-[#0e4b3e]" />
                                  <span>Apply</span>
                                </Link>
                              </div>
                            )}
                            {canCheckAllotment && (
                              <div className="py-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAllotmentModalIpo(ipo);
                                    setActiveMenuId(null);
                                  }}
                                  className="w-full flex items-center px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50/60 text-left"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 mr-2 text-emerald-600" />
                                  <span>Check Allotment</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Middle row: Price · Lot | Issue Size (or Listing Price & % for LISTED) */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 truncate">
                        ₹{ipo.minPrice}–{ipo.maxPrice} · {(ipo.lotSize || 0).toLocaleString('en-IN')} shares
                      </span>
                      {tabStatus === 'LISTED' && ENABLE_IPO_PREMIUM_DATA ? (
                        listPriceVal !== null ? (
                          <span className="shrink-0">
                            <span className="font-medium text-slate-500">List</span>{' '}
                            <span
                              className={`font-semibold ${
                                listPctVal !== null
                                  ? listPctVal >= 0
                                    ? 'text-emerald-700'
                                    : 'text-rose-600'
                                  : 'text-slate-900'
                              }`}
                            >
                              ₹{listPriceVal}
                              {listPctVal !== null
                                ? ` (${listPctVal > 0 ? '+' : ''}${listPctVal.toFixed(1)}%)`
                                : ''}
                            </span>
                          </span>
                        ) : (
                          <span className="shrink-0 font-semibold text-slate-900">—</span>
                        )
                      ) : (
                        <span className="shrink-0 font-semibold text-slate-900">
                          {ipo.issueSize !== null &&
                          ipo.issueSize !== undefined &&
                          Number(ipo.issueSize) > 0
                            ? `₹${Number(ipo.issueSize).toLocaleString('en-IN')} Cr`
                            : '—'}
                        </span>
                      )}
                    </div>

                    {/* Bottom row: Issue window + Allotment/List date | GMP (or Current & % for LISTED) */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">
                        {formatShortDate(ipo.openDate)}–{formatShortDate(ipo.closeDate)} ·{' '}
                        {isUpcomingOpenClosed
                          ? `Allot ${formatShortDate(ipo.allotmentDate)}`
                          : `List ${formatShortDate(ipo.listingDate)}`}
                      </span>
                      {ENABLE_IPO_PREMIUM_DATA && (
                        tabStatus === 'LISTED' ? (
                          cmpLoadingIds[ipo.id] ? (
                            <span className="shrink-0 inline-flex items-center gap-1 text-slate-400">
                              <Loader2 className="w-3 h-3 animate-spin" />
                            </span>
                          ) : cmpPriceVal !== null ? (
                            <span className="shrink-0">
                              <span className="font-medium text-slate-500">Current</span>{' '}
                              <span
                                className={`font-semibold ${
                                  cmpPctVal !== null
                                    ? cmpPctVal >= 0
                                      ? 'text-emerald-700'
                                      : 'text-rose-600'
                                    : 'text-slate-700'
                                }`}
                              >
                                ₹{cmpPriceVal}
                                {cmpPctVal !== null
                                  ? ` (${cmpPctVal > 0 ? '+' : ''}${cmpPctVal.toFixed(1)}%)`
                                  : ''}
                              </span>
                            </span>
                          ) : (
                            <span className="shrink-0 font-semibold text-slate-700">—</span>
                          )
                        ) : (
                          gmpVal !== null ? (
                            <span className="shrink-0">
                              <span className="font-medium text-slate-500">GMP </span>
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
                            </span>
                          ) : (
                            <span className="shrink-0 font-semibold text-slate-700">—</span>
                          )
                        )
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* IPO Data Table (Desktop) */}
          <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200 min-h-[380px]">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Company Name</th>
                  <th className="py-3 px-4">Price Band</th>
                  <th className="py-3 px-4">Lot Size</th>
                  <th className="py-3 px-4">Issue Dates</th>
                  <th className="py-3 px-4">Min. Investment</th>
                  {ENABLE_IPO_PREMIUM_DATA && (
                    <th className="py-3 px-4">
                      {tabStatus === 'LISTED' ? 'Listing Price' : 'GMP'}
                    </th>
                  )}
                  {ENABLE_IPO_PREMIUM_DATA && tabStatus === 'LISTED' && (
                    <th className="py-3 px-4">Current Price</th>
                  )}
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading ? (
                  // Loading skeleton rows
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={`skeleton-${idx}`} className="animate-pulse">
                      <td className="py-3.5 px-4">
                        <div className="h-4 bg-slate-200 rounded w-40"></div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 bg-slate-200 rounded w-20"></div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 bg-slate-200 rounded w-16"></div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 bg-slate-200 rounded w-24 mb-1"></div>
                        <div className="h-3 bg-slate-100 rounded w-20"></div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="h-4 bg-slate-200 rounded w-20"></div>
                      </td>
                      {ENABLE_IPO_PREMIUM_DATA && (
                        <td className="py-3.5 px-4">
                          <div className="h-4 bg-slate-200 rounded w-16"></div>
                        </td>
                      )}
                      {ENABLE_IPO_PREMIUM_DATA && tabStatus === 'LISTED' && (
                        <td className="py-3.5 px-4">
                          <div className="h-4 bg-slate-200 rounded w-16"></div>
                        </td>
                      )}
                      <td className="py-3.5 px-4 text-right">
                        <div className="h-6 w-6 bg-slate-200 rounded-full ml-auto"></div>
                      </td>
                    </tr>
                  ))
                ) : ipos.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6 + (ENABLE_IPO_PREMIUM_DATA ? (tabStatus === 'LISTED' ? 2 : 1) : 0)}
                      className="py-14 text-center text-slate-400"
                    >
                      <p className="font-semibold text-slate-700 text-sm">No IPOs found</p>
                      <p className="text-xs text-slate-400 mt-1">
                        No issues match your selected filters in the{' '}
                        <span className="font-medium text-slate-600">{tabStatus}</span> window.
                      </p>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-3 px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-md transition-colors"
                      >
                        Reset filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  ipos.map((ipo) => {
                    const minInvestment = (ipo.maxPrice || 0) * (ipo.lotSize || 1);
                    const isHistorical = ipo.status?.code === 'LISTED';
                    const hasGmp =
                      (ipo.gmpPrice !== null && ipo.gmpPrice !== undefined) ||
                      (ipo.gmpPercentage !== null && ipo.gmpPercentage !== undefined);

                    const isGmpPositive =
                      (ipo.gmpPercentage !== null && ipo.gmpPercentage !== undefined && ipo.gmpPercentage > 0) ||
                      (ipo.gmpPrice !== null && ipo.gmpPrice !== undefined && ipo.gmpPrice > 0);

                    const isGmpNegative =
                      (ipo.gmpPercentage !== null && ipo.gmpPercentage !== undefined && ipo.gmpPercentage < 0) ||
                      (ipo.gmpPrice !== null && ipo.gmpPrice !== undefined && ipo.gmpPrice < 0);

                    const gmpColorClass = isGmpPositive
                      ? 'text-emerald-700'
                      : isGmpNegative
                      ? 'text-red-600'
                      : 'text-slate-700';

                    const segmentLabel =
                      ipo.ipoType?.code === 'MAIN_BOARD'
                        ? 'Mainboard'
                        : ipo.ipoType?.code === 'SME'
                        ? 'SME'
                        : ipo.ipoType?.displayName || '';

                    // Condition for line 2 of column 4:
                    // If status is upcoming/open/closed: show Allotment Date
                    // If status is allotted/listed: show List Date
                    const isUpcomingOpenClosed =
                      tabStatus === 'UPCOMING' ||
                      tabStatus === 'OPEN' ||
                      tabStatus === 'CLOSED';

                    const isMenuOpen = activeMenuId === ipo.id;

                    return (
                      <tr
                        key={ipo.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        {/* 1. Company Name Only (Status & Symbol removed; segment shown if 'All' selected) */}
                        <td className="py-3.5 px-4">
                          <Link
                            to={`/ipos/${ipo.id}`}
                            state={{ from: `${location.pathname}${location.search}` }}
                            className="font-semibold text-slate-900 text-sm hover:text-[#0e4b3e] transition-colors block"
                          >
                            {ipo.companyName}
                          </Link>
                          {segmentFilter === 'ALL' && segmentLabel && (
                            <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                              {segmentLabel}
                            </span>
                          )}
                        </td>

                        {/* 2. Price Band Only */}
                        <td className="py-3.5 px-4 font-medium text-slate-800">
                          ₹{ipo.minPrice}–{ipo.maxPrice}
                        </td>

                        {/* 3. Lot Size Only (Separate Column) */}
                        <td className="py-3.5 px-4 font-medium text-slate-700">
                          {(ipo.lotSize || 0).toLocaleString('en-IN')} shares
                        </td>

                        {/* 4. Issue Dates (Line 1: open-close, Line 2: Allotment Date or List Date) */}
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-800">
                            {formatShortDate(ipo.openDate)}–{formatShortDate(ipo.closeDate)}
                          </div>
                          {isUpcomingOpenClosed ? (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Allotment:{' '}
                              <span className="text-slate-700 font-medium">
                                {formatShortDate(ipo.allotmentDate)}
                              </span>
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              List:{' '}
                              <span className="text-slate-700 font-medium">
                                {formatShortDate(ipo.listingDate)}
                              </span>
                            </div>
                          )}
                        </td>

                        {/* 5. Minimum Investment Column */}
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {formatCurrency(minInvestment)}
                        </td>

                        {/* 6. Contextual Column: Listing Price & % for LISTED; GMP for other tabs */}
                        {ENABLE_IPO_PREMIUM_DATA && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {tabStatus === 'LISTED' ? (
                            ipo.listingPrice !== null && ipo.listingPrice !== undefined ? (
                              (() => {
                                const listPrice = Number(ipo.listingPrice);
                                const computedPct =
                                  ipo.listingPercentage !== null && ipo.listingPercentage !== undefined
                                    ? Number(ipo.listingPercentage)
                                    : ipo.maxPrice > 0
                                    ? ((listPrice - ipo.maxPrice) / ipo.maxPrice) * 100
                                    : null;
                                return (
                                  <div>
                                    <div className="font-semibold text-slate-900">
                                      ₹{listPrice.toLocaleString('en-IN', {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                      })}
                                    </div>
                                    {computedPct !== null && (
                                      <div
                                        className={`text-[11px] font-medium ${
                                          computedPct >= 0 ? 'text-emerald-700' : 'text-red-600'
                                        }`}
                                      >
                                        {computedPct >= 0 ? '+' : ''}
                                        {computedPct.toFixed(2)}%
                                      </div>
                                    )}
                                  </div>
                                );
                              })()
                            ) : (
                              <span className="text-slate-400">—</span>
                            )
                          ) : hasGmp ? (
                            <div className={`font-semibold ${gmpColorClass}`}>
                              <span>
                                {ipo.gmpPercentage !== null && ipo.gmpPercentage !== undefined
                                  ? `${ipo.gmpPercentage > 0 ? '+' : ''}${ipo.gmpPercentage.toFixed(2)}%`
                                  : ''}
                              </span>
                              {ipo.gmpPrice !== null && ipo.gmpPrice !== undefined && (
                                <span className="text-[11px] ml-1 font-medium">
                                  {ipo.gmpPercentage !== null && ipo.gmpPercentage !== undefined ? '· ' : ''}
                                  {ipo.gmpPrice < 0 ? `-₹${Math.abs(ipo.gmpPrice)}` : `₹${ipo.gmpPrice}`}
                                </span>
                              )}
                            </div>
                          ) : isHistorical ? (
                            <span className="text-slate-500 italic">Historical</span>
                          ) : (
                            <span className="text-slate-400">Not available</span>
                          )}
                        </td>
                        )}

                        {/* Contextual Current Price Column (LISTED tab; updated via batch API) */}
                        {ENABLE_IPO_PREMIUM_DATA && tabStatus === 'LISTED' && (
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {cmpLoadingIds[ipo.id] ? (
                              <span className="inline-flex items-center gap-1.5 text-slate-400 text-[11px]">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Fetching...</span>
                              </span>
                            ) : ipo.currentPrice !== null && ipo.currentPrice !== undefined ? (
                              <div>
                                <div className="font-semibold text-slate-900">
                                  ₹{Number(ipo.currentPrice).toLocaleString('en-IN', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </div>
                                {ipo.currentPercentage !== null &&
                                  ipo.currentPercentage !== undefined && (
                                    <div
                                      className={`text-[11px] font-medium ${
                                        Number(ipo.currentPercentage) >= 0
                                          ? 'text-emerald-700'
                                          : 'text-red-600'
                                      }`}
                                    >
                                      {Number(ipo.currentPercentage) >= 0 ? '+' : ''}
                                      {Number(ipo.currentPercentage).toFixed(2)}%
                                    </div>
                                  )}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        )}

                        {/* 7. Action Column (Three-dots button with contextual dropdown menu) */}
                        <td className="py-3.5 px-4 text-right relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuId((prev) => (prev === ipo.id ? null : ipo.id));
                            }}
                            className={`p-1.5 rounded-lg border transition-colors inline-flex items-center justify-center ${
                              isMenuOpen
                                ? 'bg-[#e8f5ee] border-emerald-300 text-[#0e4b3e]'
                                : 'border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                            aria-label={`Actions for ${ipo.companyName}`}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {/* Contextual Action Dropdown Menu */}
                          {isMenuOpen && (
                            <div className="absolute right-4 mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1.5 z-40 text-left animate-in fade-in zoom-in-95 duration-100 divide-y divide-slate-100">
                              {/* 1. View Details (Available for ALL statuses) */}
                              <div className="py-0.5">
                                <Link
                                  to={`/ipos/${ipo.id}`}
                                  state={{ from: `${location.pathname}${location.search}` }}
                                  onClick={() => setActiveMenuId(null)}
                                  className="flex items-center px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5 mr-2 text-slate-400" />
                                  <span>View Details</span>
                                </Link>
                              </div>

                              {/* 2. Apply (OPEN only; Apply & Bulk Apply removed from CLOSED/UPCOMING) */}
                              {(ipo.status?.code === 'OPEN' || tabStatus === 'OPEN') && (
                                <div className="py-0.5">
                                  <Link
                                    to={`/applications/new?ipo=${ipo.id}`}
                                    onClick={() => setActiveMenuId(null)}
                                    className="flex items-center px-3.5 py-2 text-xs font-semibold text-[#0e4b3e] hover:bg-emerald-50/60 transition-colors"
                                  >
                                    <FileText className="w-3.5 h-3.5 mr-2 text-[#0e4b3e]" />
                                    <span>Apply</span>
                                  </Link>
                                </div>
                              )}

                              {/* 3. Check Allotment Modal & Registrar URL (Allotted and Listed statuses only) */}
                              {(ipo.status?.code === 'ALLOTTED' ||
                                ipo.status?.code === 'LISTED' ||
                                tabStatus === 'ALLOTTED' ||
                                tabStatus === 'LISTED') && (
                                <div className="py-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAllotmentModalIpo(ipo);
                                      setActiveMenuId(null);
                                    }}
                                    className="w-full flex items-center px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50/60 transition-colors text-left"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 mr-2 text-emerald-600" />
                                    <span>Check Allotment</span>
                                  </button>
                                </div>
                              )}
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
                Showing {startIdx}–{endIdx} of {total} issues
              </span>

              {/* Page Size Selector (Requirement 12, default 20) */}
              <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                <span className="text-slate-500">Show:</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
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

      <CheckAllotmentModal
        ipo={allotmentModalIpo}
        isOpen={Boolean(allotmentModalIpo)}
        onClose={() => setAllotmentModalIpo(null)}
      />
    </div>
  );
};

export default IposPage;
