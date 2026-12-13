import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  ExternalLink,
  Info,
  ArrowLeft,
  Building2,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  FileText,
  Loader2,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { ipoApi, applicationApi, type ApiError } from '@/services/api';
import { ENABLE_IPO_PREMIUM_DATA } from '@/config/features';
import type { IPO, IPOSubscription, Application } from '@/types';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Toast } from '@/components/ui/Toast';
import { CheckAllotmentModal } from '@/components/ipos/CheckAllotmentModal';
import { IpoApplicationsModal } from '@/components/ipos/IpoApplicationsModal';
import { ApplicationDetailModal } from '@/components/applications/ApplicationDetailModal';
import { formatCurrency } from '@/utils/formatters';
import { getPreservedIpoUrl } from './IposPage';

export const IpoDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshApplications } = useData();
  const [isAllotmentModalOpen, setIsAllotmentModalOpen] = useState(false);
  const [isAppsModalOpen, setIsAppsModalOpen] = useState(false);
  const [selectedDetailApp, setSelectedDetailApp] = useState<Application | null>(null);

  // Helper to preserve filters and pagination when navigating back to IPO listing page
  const handleBackToIpos = () => {
    if (location.state?.from) {
      navigate(location.state.from);
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(getPreservedIpoUrl());
    }
  };

  const ipoId = Number(id);
  const [ipo, setIpo] = useState<IPO | null>(null);
  const [loading, setLoading] = useState(true);
  const [cmpLoading, setCmpLoading] = useState(false);
  const [linkedApps, setLinkedApps] = useState<Application[]>([]);
  const [linkedAppsCount, setLinkedAppsCount] = useState<number>(0);
  const [appsLoading, setAppsLoading] = useState(false);
  const [subDimension, setSubDimension] = useState<'BY_SHARE' | 'BY_APPLICATION'>('BY_SHARE');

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

  useEffect(() => {
    if (!ipoId || isNaN(ipoId)) {
      setLoading(false);
      return;
    }

    let isActive = true;
    setLoading(true);
    setCmpLoading(false);

    ipoApi
      .getIpoById(ipoId)
      .then((res) => {
        if (!isActive) return;
        if (res && res.success && res.data) {
          const item = res.data;
          setIpo({
            ...item,
            subscriptions: item.subscriptions || item.subscriptionDetails || [],
            subscriptionDetails: item.subscriptionDetails || item.subscriptions || [],
          });

          // Fetch fresh live CMP asynchronously on-demand without blocking page render
          if (ENABLE_IPO_PREMIUM_DATA && item.status?.code === 'LISTED') {
            setCmpLoading(true);
            ipoApi
              .getIpoCurrentPrice(ipoId)
              .then((cmpRes) => {
                if (!isActive) return;
                if (cmpRes && cmpRes.success && cmpRes.data) {
                  setIpo((prev) =>
                    prev
                      ? {
                          ...prev,
                          currentPrice: cmpRes.data.currentPrice,
                          currentPercentage: cmpRes.data.currentPercentage,
                          currentPriceFetchedAt: cmpRes.data.currentPriceFetchedAt,
                          currentGainFromIssuePrice: cmpRes.data.currentGainFromIssuePrice,
                          currentGainFromIssuePercentage: cmpRes.data.currentGainFromIssuePercentage,
                          netReturnPerLot: cmpRes.data.netReturnPerLot,
                          isProfit: cmpRes.data.isProfit,
                        }
                      : prev,
                  );
                }
              })
              .catch((cmpErr) => {
                console.warn('Non-blocking CMP fetch notice:', cmpErr);
              })
              .finally(() => {
                if (isActive) {
                  setCmpLoading(false);
                }
              });
          }
        } else {
          setIpo(null);
        }
      })
      .catch((err: any) => {
        if (!isActive) return;
        console.error('Failed to load IPO details:', err);
        const apiError = err as ApiError;
        setToast({
          isOpen: true,
          variant: 'error',
          title: 'Failed to load IPO',
          message:
            apiError.message ||
            'Unable to fetch details for this IPO from the server.',
        });
        setIpo(null);
      })
      .finally(() => {
        if (isActive) {
          setLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [ipoId]);

  const fetchLinkedApplications = useCallback(async () => {
    if (!ipoId || isNaN(ipoId)) return;
    setAppsLoading(true);
    try {
      const res = await applicationApi.getApplications({ ipoId, limit: 100 });
      if (res?.success && res.data) {
        const list = res.data.applications || [];
        setLinkedApps(list);
        setLinkedAppsCount(res.data.total ?? list.length);
      } else {
        setLinkedApps([]);
        setLinkedAppsCount(0);
      }
    } catch {
      // Detail page can be viewed unauthenticated or without user apps; default to 0 silently
      setLinkedApps([]);
      setLinkedAppsCount(0);
    } finally {
      setAppsLoading(false);
    }
  }, [ipoId]);

  useEffect(() => {
    void fetchLinkedApplications();
  }, [fetchLinkedApplications]);

  const formatMilestoneDate = (dateStr?: string | null) => {
    if (!dateStr) return 'TBA';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  // Parse Lead Managers list cleanly
  const leadManagerList = useMemo(() => {
    if (!ipo?.leadManagers) return [];
    const unescaped = ipo.leadManagers
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"');
    return unescaped
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }, [ipo?.leadManagers]);

  // Loading Skeleton State
  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-pulse">
        {/* Header Skeleton */}
        <div className="space-y-2">
          <div className="h-4 bg-slate-200 rounded w-28"></div>
          <div className="flex justify-between items-center">
            <div className="space-y-2">
              <div className="h-7 bg-slate-200 rounded w-64"></div>
              <div className="h-4 bg-slate-100 rounded w-40"></div>
            </div>
            <div className="h-9 bg-slate-200 rounded w-28"></div>
          </div>
        </div>

        {/* Top Banner Skeleton */}
        <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-2xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="p-6 space-y-2">
                <div className="h-3 bg-slate-100 rounded w-24"></div>
                <div className="h-7 bg-slate-200 rounded w-32"></div>
                <div className="h-3.5 bg-slate-100 rounded w-28"></div>
              </div>
            ))}
          </div>
        </div>

        {/* Main Content Grid Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-6">
            <Card>
              <CardContent className="p-6 md:p-8 space-y-4">
                <div className="h-5 bg-slate-200 rounded w-32"></div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-20 bg-slate-100 rounded"></div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
          <div className="lg:col-span-4 space-y-6">
            <Card>
              <CardContent className="p-6 space-y-4">
                <div className="h-5 bg-slate-200 rounded w-32"></div>
                <div className="h-10 bg-slate-200 rounded"></div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // Not Found State
  if (!ipo) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        <Toast
          isOpen={toast.isOpen}
          onClose={() => setToast((prev) => ({ ...prev, isOpen: false }))}
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
        />
        <div className="p-12 text-center space-y-4 bg-white rounded-xl border border-slate-200">
          <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
          <h2 className="text-xl font-bold text-slate-800">IPO Not Found</h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            The requested issue details could not be found or have been removed.
          </p>
          <Button variant="primary" onClick={handleBackToIpos}>
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            Back to IPOs
          </Button>
        </div>
      </div>
    );
  }

  // Status Codes
  const statusCode = ipo.status?.code || 'UPCOMING';
  const isAllotted = statusCode === 'ALLOTTED';
  const isOpen = statusCode === 'OPEN';
  const isClosed = statusCode === 'CLOSED';
  const isListed = statusCode === 'LISTED';
  const isUpcoming = statusCode === 'UPCOMING';

  // Strict Backend-Calculated Values (Zero Frontend Financial Calculation - Requirement 9 & 12)
  const minInvestment = ipo.minInvestment ?? 0;
  const listingPrice = ipo.listingPrice !== null && ipo.listingPrice !== undefined ? Number(ipo.listingPrice) : null;
  const currentPrice = ipo.currentPrice !== null && ipo.currentPrice !== undefined ? Number(ipo.currentPrice) : null;
  const listingGainPrice = ipo.listingGainPrice ?? 0;
  const listingGainPercentage = ipo.listingGainPercentage ?? 0;
  const currentGainFromIssuePercentage = ipo.currentGainFromIssuePercentage ?? null;
  const netReturnPerLot = ipo.netReturnPerLot ?? null;
  const estimatedListingPrice = ipo.estimatedListingPrice ?? null;
  const isProfit = ipo.isProfit ?? true;

  // GMP Check
  const hasGmp =
    (ipo.gmpPrice !== null && ipo.gmpPrice !== undefined) ||
    (ipo.gmpPercentage !== null && ipo.gmpPercentage !== undefined);

  const isGmpPositive =
    (ipo.gmpPercentage !== null && ipo.gmpPercentage !== undefined && ipo.gmpPercentage > 0) ||
    (ipo.gmpPrice !== null && ipo.gmpPrice !== undefined && ipo.gmpPrice > 0);

  const isGmpNegative =
    (ipo.gmpPercentage !== null && ipo.gmpPercentage !== undefined && ipo.gmpPercentage < 0) ||
    (ipo.gmpPrice !== null && ipo.gmpPrice !== undefined && ipo.gmpPrice < 0);

  // Subscriptions Filtered by Selected Toggle
  const allSubs: IPOSubscription[] = ipo.subscriptionDetails || ipo.subscriptions || [];
  const filteredSubs = allSubs.filter(
    (s) => s.subscriptionType?.code === subDimension
  );

  // Milestone Completion Helpers
  const isMilestoneCompleted = (milestone: 'OPEN' | 'CLOSE' | 'ALLOTMENT' | 'LISTING') => {
    switch (milestone) {
      case 'OPEN':
        return ['OPEN', 'CLOSED', 'ALLOTTED', 'LISTED'].includes(statusCode);
      case 'CLOSE':
        return ['CLOSED', 'ALLOTTED', 'LISTED'].includes(statusCode);
      case 'ALLOTMENT':
        return ['ALLOTTED', 'LISTED'].includes(statusCode) || ipo.isAllotmentDeclared;
      case 'LISTING':
        return statusCode === 'LISTED';
      default:
        return false;
    }
  };

  const exchangeSegmentLabel =
    ipo.ipoType?.code === 'MAIN_BOARD'
      ? 'Mainboard'
      : ipo.ipoType?.code === 'SME'
      ? 'SME Board'
      : ipo.ipoType?.displayName || '';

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

      {/* Breadcrumb & Navigation */}
      <div>
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <Link
            to={location.state?.from || getPreservedIpoUrl()}
            className="hover:text-slate-800 transition-colors font-medium"
          >
            IPOs
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-medium truncate max-w-md">{ipo.companyName}</span>
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight leading-snug">
                {ipo.companyName}
              </h1>
              <Badge
                variant={
                  isAllotted
                    ? 'brand'
                    : isOpen
                    ? 'green'
                    : isClosed
                    ? 'amber'
                    : isListed
                    ? 'slate'
                    : 'blue'
                }
                size="sm"
              >
                {ipo.status?.displayName || statusCode}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 sm:mt-1">
              {ipo.symbol || '—'} · {exchangeSegmentLabel}
            </p>
          </div>

          {/* Top Right Back Button - Aligned with Title Row */}
          <div className="shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleBackToIpos}
              className="flex items-center gap-1.5 shadow-2xs font-semibold px-2.5 sm:px-3"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back to IPOs</span>
              <span className="sm:hidden">Back</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Top Key Metrics Banner (2x2 Spaced White Cards on Mobile, Unified 1x4 Banner on Desktop) */}
      <div className="lg:bg-slate-200/80 lg:rounded-xl lg:border lg:border-slate-200/90 lg:overflow-hidden lg:shadow-2xs">
        <div
          className={`grid grid-cols-2 ${
            ENABLE_IPO_PREMIUM_DATA ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          } gap-2.5 lg:gap-px`}
        >
          {/* Column 1: Listing Gain (if Listed) OR GMP (if Not Listed) */}
          {ENABLE_IPO_PREMIUM_DATA && (
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs lg:rounded-none lg:border-0 lg:shadow-none p-3.5 sm:p-5 lg:p-6 space-y-0.5 sm:space-y-1">
            {isListed ? (
              <>
                <div className="text-[10px] sm:text-xs uppercase font-semibold text-slate-500 tracking-wider">
                  LISTING GAIN
                </div>
                <div
                  className={`text-base sm:text-2xl font-bold tracking-tight ${
                    listingGainPrice >= 0 ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {listingGainPrice >= 0
                    ? `+₹${listingGainPrice.toFixed(2)}`
                    : `-₹${Math.abs(listingGainPrice).toFixed(2)}`}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-500 font-medium leading-snug">
                  <span
                    className={
                      listingGainPercentage >= 0
                        ? 'text-emerald-700 font-semibold'
                        : 'text-red-600 font-semibold'
                    }
                  >
                    {listingGainPercentage >= 0
                      ? `+${listingGainPercentage.toFixed(2)}%`
                      : `${listingGainPercentage.toFixed(2)}%`}
                  </span>
                  {listingPrice !== null && (
                    <span className="block sm:inline">
                      <span className="hidden sm:inline"> · </span>
                      listed at ₹
                      {listingPrice.toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="text-[10px] sm:text-xs uppercase font-semibold text-slate-500 tracking-wider">
                  GMP
                </div>
                {hasGmp ? (
                  <>
                    <div
                      className={`text-base sm:text-2xl font-bold tracking-tight ${
                        isGmpPositive
                          ? 'text-emerald-700'
                          : isGmpNegative
                          ? 'text-red-600'
                          : 'text-slate-800'
                      }`}
                    >
                      {(ipo.gmpPrice ?? 0) >= 0
                        ? `+₹${Number(ipo.gmpPrice).toFixed(2)}`
                        : `-₹${Math.abs(ipo.gmpPrice!).toFixed(2)}`}
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-500 font-medium leading-snug">
                      <span
                        className={
                          isGmpPositive
                            ? 'text-emerald-700 font-semibold'
                            : isGmpNegative
                            ? 'text-red-600 font-semibold'
                            : 'text-slate-600 font-semibold'
                        }
                      >
                        {(ipo.gmpPercentage ?? 0) >= 0
                          ? `+${ipo.gmpPercentage?.toFixed(2)}%`
                          : `${ipo.gmpPercentage?.toFixed(2)}%`}
                      </span>
                      <span className="block sm:inline">
                        <span className="hidden sm:inline"> · </span>
                        Est. ₹
                        {estimatedListingPrice !== null
                          ? estimatedListingPrice.toLocaleString('en-IN')
                          : '—'}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-sm sm:text-2xl font-bold text-slate-400 tracking-tight">
                      Not available
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-400 font-medium">
                      Awaiting updates
                    </div>
                  </>
                )}
              </>
            )}
          </div>
          )}

          {/* Column 2: Price Band */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs lg:rounded-none lg:border-0 lg:shadow-none p-3.5 sm:p-5 lg:p-6 space-y-0.5 sm:space-y-1">
            <div className="text-[10px] sm:text-xs uppercase font-semibold text-slate-500 tracking-wider">
              PRICE BAND
            </div>
            <div className="text-base sm:text-2xl font-bold text-slate-900 tracking-tight">
              {ipo.minPrice === ipo.maxPrice
                ? `₹${ipo.maxPrice}`
                : `₹${(ipo.minPrice || 0).toLocaleString('en-IN')}–${(ipo.maxPrice || 0).toLocaleString('en-IN')}`}
            </div>
            <div className="text-[11px] sm:text-xs text-slate-500 font-medium">
              {ipo.issueSize ? `₹${ipo.issueSize} cr issue` : 'Issue size TBA'}
            </div>
          </div>

          {/* Column 3: Lot Size */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs lg:rounded-none lg:border-0 lg:shadow-none p-3.5 sm:p-5 lg:p-6 space-y-0.5 sm:space-y-1">
            <div className="text-[10px] sm:text-xs uppercase font-semibold text-slate-500 tracking-wider">
              LOT SIZE
            </div>
            <div className="text-base sm:text-2xl font-bold text-slate-900 tracking-tight">
              {(ipo.lotSize || 0).toLocaleString('en-IN')} shares
            </div>
            <div className="text-[11px] sm:text-xs text-slate-500 font-medium">
              ₹{minInvestment.toLocaleString('en-IN')} minimum
            </div>
          </div>

          {/* Column 4: Current Price (if Listed) OR Minimum Investment */}
          <div
            className={`bg-white rounded-xl border border-slate-200/90 shadow-2xs lg:rounded-none lg:border-0 lg:shadow-none p-3.5 sm:p-5 lg:p-6 space-y-0.5 sm:space-y-1 ${
              !ENABLE_IPO_PREMIUM_DATA ? 'col-span-2 lg:col-span-1' : ''
            }`}
          >
            {ENABLE_IPO_PREMIUM_DATA && isListed ? (
              <>
                <div className="text-[10px] sm:text-xs uppercase font-semibold text-slate-500 tracking-wider flex items-center gap-1.5">
                  <span>CURRENT PRICE</span>
                  {cmpLoading && <Loader2 className="w-3 h-3 animate-spin text-slate-400" />}
                </div>
                <div className="text-base sm:text-2xl font-bold text-slate-900 tracking-tight">
                  {cmpLoading ? (
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-base font-medium text-slate-500">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Fetching...</span>
                    </span>
                  ) : currentPrice !== null ? (
                    `₹${currentPrice.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`
                  ) : (
                    '—'
                  )}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-500 font-medium">
                  {cmpLoading ? (
                    'Updating live price'
                  ) : currentGainFromIssuePercentage !== null ? (
                    <span
                      className={
                        currentGainFromIssuePercentage >= 0
                          ? 'text-emerald-700 font-semibold'
                          : 'text-red-600 font-semibold'
                      }
                    >
                      {currentGainFromIssuePercentage >= 0
                        ? `+${currentGainFromIssuePercentage.toFixed(2)}%`
                        : `${currentGainFromIssuePercentage.toFixed(2)}%`}{' '}
                      vs issue
                    </span>
                  ) : (
                    'Against issue price'
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="text-[10px] sm:text-xs uppercase font-semibold text-slate-500 tracking-wider">
                  MIN. INVESTMENT
                </div>
                <div className="text-base sm:text-2xl font-bold text-slate-900 tracking-tight">
                  {formatCurrency(minInvestment)}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-500 font-medium">
                  1 lot ({(ipo.lotSize || 0).toLocaleString('en-IN')} shares)
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Compact Quick Action & Applications Bar */}
      <div className="lg:hidden bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5 shadow-2xs">
        {isListed && netReturnPerLot !== null && (
          <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
            <span className="text-slate-600 font-medium">
              Net return / lot ({ipo.lotSize || 1} shares)
            </span>
            <span
              className={`font-bold ${
                netReturnPerLot >= 0 ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {netReturnPerLot >= 0
                ? `+₹${netReturnPerLot.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
                : `-₹${Math.abs(netReturnPerLot).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2">
          {isOpen && (
            <Button
              variant="primary"
              size="sm"
              className="flex-1"
              onClick={() => navigate(`/applications/new?ipo=${ipo.id}`)}
            >
              <FileText className="w-3.5 h-3.5 mr-1.5" />
              Apply for IPO
            </Button>
          )}
          {(isAllotted || isListed) && (
            <Button
              variant="primary"
              size="sm"
              className="flex-1"
              onClick={() => setIsAllotmentModalOpen(true)}
            >
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
              Check allotment
            </Button>
          )}
          {!isUpcoming && (
            <Button
              variant="secondary"
              size="sm"
              className={isOpen || isAllotted || isListed ? 'shrink-0' : 'flex-1'}
              onClick={() => setIsAppsModalOpen(true)}
            >
              <FileText className="w-3.5 h-3.5 mr-1.5 text-slate-500" />
              <span>Applications ({appsLoading ? '…' : linkedAppsCount})</span>
            </Button>
          )}
        </div>

        {(isClosed || isUpcoming) && (
          <p className="text-[11px] text-slate-500 leading-snug">
            {isClosed
              ? `Bidding closed. Allotment expected on ${formatMilestoneDate(ipo.allotmentDate)}.`
              : `Bidding opens on ${formatMilestoneDate(ipo.openDate)}.`}
          </p>
        )}
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column: Timeline, Subscription Breakdown & Lead Managers */}
        <div className="lg:col-span-8 space-y-4 sm:space-y-6">
          {/* Mobile Frameless Connected Timeline Stepper (Original position, above Subscription Breakdown) */}
          <div className="md:hidden py-1">
            <div className="relative grid grid-cols-4 gap-1">
              <div className="absolute left-[12.5%] right-[12.5%] top-[7px] h-0.5 bg-slate-200" />
              {[
                {
                  label: 'Open',
                  date: ipo.openDate,
                  done: isMilestoneCompleted('OPEN'),
                  active: false,
                },
                {
                  label: 'Close',
                  date: ipo.closeDate,
                  done: isMilestoneCompleted('CLOSE'),
                  active: isOpen,
                },
                {
                  label: 'Allotment',
                  date: ipo.allotmentDate,
                  done: isMilestoneCompleted('ALLOTMENT'),
                  active: isClosed,
                },
                {
                  label: 'List',
                  date: ipo.listingDate,
                  done: isMilestoneCompleted('LISTING'),
                  active: isAllotted,
                },
              ].map((step) => {
                const shortDate = (() => {
                  if (!step.date) return 'TBA';
                  const d = new Date(step.date);
                  if (Number.isNaN(d.getTime())) return 'TBA';
                  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
                })();

                return (
                  <div key={step.label} className="relative flex flex-col items-center text-center">
                    <span
                      className={`w-3.5 h-3.5 rounded-full border-2 border-white shadow-2xs z-10 ${
                        step.done
                          ? 'bg-[#0e4b3e]'
                          : step.active
                          ? 'bg-amber-500 ring-2 ring-amber-200'
                          : 'bg-slate-300'
                      }`}
                    />
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 mt-1.5">
                      {step.label}
                    </span>
                    <span className="text-xs font-bold text-slate-800 mt-0.5">{shortDate}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Issue Timeline Card (Desktop / Tablet) */}
          <Card className="hidden md:block">
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-3 sm:space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900">Issue timeline</h3>
              </div>

              {/* 4 Milestones Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3">
                {/* Step 1: Open */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 sm:p-3.5 space-y-0.5 sm:space-y-1">
                  <span
                    className={`text-[10px] font-semibold px-1.5 sm:px-2 py-0.5 rounded ${
                      isMilestoneCompleted('OPEN')
                        ? 'text-emerald-800 bg-emerald-100'
                        : 'text-blue-800 bg-blue-100'
                    }`}
                  >
                    {isMilestoneCompleted('OPEN') ? 'Completed' : 'Upcoming'}
                  </span>
                  <div className="text-xs sm:text-sm font-bold text-slate-900 pt-1">
                    {formatMilestoneDate(ipo.openDate)}
                  </div>
                  <div className="text-[11px] text-slate-500">Bidding Opens</div>
                </div>

                {/* Step 2: Close */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 sm:p-3.5 space-y-0.5 sm:space-y-1">
                  <span
                    className={`text-[10px] font-semibold px-1.5 sm:px-2 py-0.5 rounded ${
                      isMilestoneCompleted('CLOSE')
                        ? 'text-emerald-800 bg-emerald-100'
                        : isOpen
                        ? 'text-amber-800 bg-amber-100 font-bold'
                        : 'text-slate-600 bg-slate-200'
                    }`}
                  >
                    {isMilestoneCompleted('CLOSE')
                      ? 'Completed'
                      : isOpen
                      ? 'Open Now'
                      : 'Upcoming'}
                  </span>
                  <div className="text-xs sm:text-sm font-bold text-slate-900 pt-1">
                    {formatMilestoneDate(ipo.closeDate)}
                  </div>
                  <div className="text-[11px] text-slate-500">Bidding Closes</div>
                </div>

                {/* Step 3: Allotment */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 sm:p-3.5 space-y-0.5 sm:space-y-1">
                  <span
                    className={`text-[10px] font-semibold px-1.5 sm:px-2 py-0.5 rounded ${
                      isMilestoneCompleted('ALLOTMENT')
                        ? 'text-emerald-800 bg-emerald-100'
                        : 'text-blue-800 bg-blue-100'
                    }`}
                  >
                    {isMilestoneCompleted('ALLOTMENT') ? 'Declared' : 'Pending'}
                  </span>
                  <div className="text-xs sm:text-sm font-bold text-slate-900 pt-1">
                    {formatMilestoneDate(ipo.allotmentDate)}
                  </div>
                  <div className="text-[11px] text-slate-500">Allotment Date</div>
                </div>

                {/* Step 4: Listing */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 sm:p-3.5 space-y-0.5 sm:space-y-1">
                  <span
                    className={`text-[10px] font-semibold px-1.5 sm:px-2 py-0.5 rounded ${
                      isMilestoneCompleted('LISTING')
                        ? 'text-emerald-800 bg-emerald-100'
                        : 'text-slate-600 bg-slate-200'
                    }`}
                  >
                    {isMilestoneCompleted('LISTING') ? 'Listed' : 'Upcoming'}
                  </span>
                  <div className="text-xs sm:text-sm font-bold text-slate-900 pt-1">
                    {formatMilestoneDate(ipo.listingDate)}
                  </div>
                  <div className="text-[11px] text-slate-500">Exchange Listing</div>
                </div>
              </div>

              {/* Status Note */}
              <p className="hidden sm:block text-xs text-slate-500">
                {isAllotted
                  ? `Allotment declared on ${formatMilestoneDate(ipo.allotmentDate)}. Check your application status.`
                  : isOpen
                  ? `Bidding is open until ${formatMilestoneDate(ipo.closeDate)}, 17:00 IST.`
                  : isClosed
                  ? `Bidding closed on ${formatMilestoneDate(ipo.closeDate)}. Awaiting allotment declaration on ${formatMilestoneDate(ipo.allotmentDate)}.`
                  : isListed
                  ? `Successfully listed on exchange on ${formatMilestoneDate(ipo.listingDate)}.`
                  : `Bidding opens on ${formatMilestoneDate(ipo.openDate)}.`}
              </p>
            </CardContent>
          </Card>

          {/* Subscription Breakdown Card (Requirement 5 & 6) */}
          {ENABLE_IPO_PREMIUM_DATA && (
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-3.5 sm:space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900">Subscription breakdown</h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                    Live bidding metrics received from exchange feeds.
                  </p>
                </div>

                {/* Responsive Segmented Tags for By Shares / By Applications */}
                <div className="w-full sm:w-auto p-1 bg-slate-100 rounded-lg sm:rounded-xl border border-slate-200/80 grid grid-cols-2 sm:inline-flex sm:flex-row gap-1 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setSubDimension('BY_SHARE')}
                    className={`px-3 sm:px-4 py-1.5 text-xs font-semibold rounded-md sm:rounded-lg transition-all duration-150 text-center ${
                      subDimension === 'BY_SHARE'
                        ? 'bg-white text-[#0e4b3e] shadow-xs border border-emerald-100 font-bold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
                    }`}
                  >
                    By shares
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubDimension('BY_APPLICATION')}
                    className={`px-3 sm:px-4 py-1.5 text-xs font-semibold rounded-md sm:rounded-lg transition-all duration-150 text-center ${
                      subDimension === 'BY_APPLICATION'
                        ? 'bg-white text-[#0e4b3e] shadow-xs border border-emerald-100 font-bold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
                    }`}
                  >
                    By applications
                  </button>
                </div>
              </div>

              {/* Breakdown Compact Grouped List (Mobile) */}
              <div className="md:hidden">
                {filteredSubs.length > 0 ? (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                    {filteredSubs.map((s) => (
                      <div key={s.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {s.category?.displayName || 'Investor'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Offered{' '}
                            {s.offeredUnits !== undefined && s.offeredUnits !== null
                              ? s.offeredUnits.toLocaleString('en-IN')
                              : '—'}{' '}
                            · Applied{' '}
                            {s.appliedUnits !== undefined && s.appliedUnits !== null
                              ? s.appliedUnits.toLocaleString('en-IN')
                              : '—'}
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-bold text-emerald-700">
                          {s.subscriptionTimes !== null && s.subscriptionTimes !== undefined
                            ? `${Number(s.subscriptionTimes).toFixed(2)}x`
                            : '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-white py-6 px-4 text-center text-slate-400">
                    <p className="font-semibold text-slate-600 text-xs">
                      No subscription figures available
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {isUpcoming
                        ? 'Data will appear once bidding starts.'
                        : `No ${subDimension === 'BY_SHARE' ? 'share' : 'application'} breakdown recorded.`}
                    </p>
                  </div>
                )}
              </div>

              {/* Breakdown Table (Desktop) */}
              <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200 min-h-[160px]">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Investor category</th>
                      <th className="py-2.5 px-4 text-right">
                        {subDimension === 'BY_SHARE' ? 'Offered Shares' : 'Offered Applications'}
                      </th>
                      <th className="py-2.5 px-4 text-right">
                        {subDimension === 'BY_SHARE' ? 'Applied Shares' : 'Applied Applications'}
                      </th>
                      <th className="py-2.5 px-4 text-right">Subscription</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredSubs.length > 0 ? (
                      filteredSubs.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3 px-4 font-semibold text-slate-800">
                            <div>{s.category?.displayName || 'Investor'}</div>
                          </td>
                          <td className="py-3 px-4 text-right font-medium text-slate-700">
                            {s.offeredUnits !== undefined && s.offeredUnits !== null
                              ? s.offeredUnits.toLocaleString('en-IN')
                              : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-medium text-slate-700">
                            {s.appliedUnits !== undefined && s.appliedUnits !== null
                              ? s.appliedUnits.toLocaleString('en-IN')
                              : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-emerald-700">
                            {s.subscriptionTimes !== null && s.subscriptionTimes !== undefined
                              ? `${Number(s.subscriptionTimes).toFixed(2)}x`
                              : '—'}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-slate-400">
                          <p className="font-semibold text-slate-600 text-sm">
                            No subscription figures available
                          </p>
                          <p className="text-xs text-slate-400 mt-1">
                            {isUpcoming
                              ? 'Subscription data will be recorded once bidding commences.'
                              : `No ${subDimension === 'BY_SHARE' ? 'share' : 'application'} breakdown recorded for this issue.`}
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
          )}

          {/* Dedicated Block for Lead Managers */}
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-3 sm:space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 sm:p-2 bg-emerald-50 text-[#0e4b3e] rounded-lg">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900">Lead Managers</h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                    Book Running Lead Managers (BRLMs) & Merchant Bankers
                  </p>
                </div>
              </div>

              {leadManagerList.length > 0 ? (
                <ol className="space-y-1.5 sm:space-y-2 text-xs text-slate-800 pt-1">
                  {leadManagerList.map((manager, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-semibold text-slate-500 w-4 shrink-0 text-right">
                        {idx + 1}.
                      </span>
                      <span className="font-medium text-slate-800 leading-snug sm:leading-relaxed">
                        {manager}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="py-4 text-center text-slate-400 text-xs">
                  Lead manager details will be updated upon prospectus publication.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Mobile Compact Registrar Card */}
          <div className="lg:hidden">
            <Card>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Registrar
                    </div>
                    <div className="font-semibold text-slate-900 text-sm mt-0.5 truncate">
                      {ipo.registrar || 'Registrar to be announced'}
                    </div>
                  </div>
                  <Badge variant={ipo.isAllotmentDeclared ? 'brand' : 'slate'} size="sm">
                    {ipo.isAllotmentDeclared ? 'Declared' : 'Pending'}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-slate-100">
                  <span className="text-slate-500">
                    Allotment:{' '}
                    <span className="font-semibold text-slate-800">
                      {formatMilestoneDate(ipo.allotmentDate)}
                    </span>
                  </span>
                  {ipo.registrarUrl && (
                    <a
                      href={ipo.registrarUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#0e4b3e] hover:underline"
                    >
                      <span>Open portal</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right Column (Desktop Only: CMP, Status Action, Registrar & Linked Applications) */}
        <div className="hidden lg:block lg:col-span-4 space-y-6">
          {/* Current Market Price Block (Requirement 10) */}
          {isListed && (
            <Card
              className={
                isProfit
                  ? 'border-emerald-200/80 bg-gradient-to-br from-white to-emerald-50/30 shadow-xs'
                  : 'border-red-200/80 bg-gradient-to-br from-white to-red-50/30 shadow-xs'
              }
            >
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {/* Profit image / Loss image (Requirement 10) */}
                    <div
                      className={`p-1.5 rounded-md ${
                        isProfit ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {isProfit ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : (
                        <TrendingDown className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Current Market Price</h3>
                    </div>
                  </div>
                  <Badge variant={isProfit ? 'green' : 'amber'} size="sm">
                    {isProfit ? 'In Profit' : 'In Loss'}
                  </Badge>
                </div>

                <div className="pt-1">
                  <div className="flex items-baseline gap-2">
                    {cmpLoading ? (
                      <div className="inline-flex items-center gap-2 text-lg font-semibold text-slate-500 py-1">
                        <Loader2 className="w-5 h-5 animate-spin text-slate-500" />
                        <span>Fetching live price...</span>
                      </div>
                    ) : (
                      <>
                        <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
                          {currentPrice !== null
                            ? `₹${currentPrice.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}`
                            : '—'}
                        </div>
                        {currentGainFromIssuePercentage !== null && (
                          <div
                            className={`text-xs font-bold ${
                              currentGainFromIssuePercentage >= 0 ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {currentGainFromIssuePercentage >= 0
                              ? `+${currentGainFromIssuePercentage.toFixed(2)}%`
                              : `${currentGainFromIssuePercentage.toFixed(2)}%`}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  {/* Against issue price (Requirement 10) */}
                  <div className="text-xs text-slate-500 mt-0.5">
                    {cmpLoading ? 'Updating live market price' : 'Against issue price'}
                  </div>
                </div>

                {/* Price Breakdown Grid (No issue price row - Requirement 10; Net return from BE) */}
                <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Listing price</span>
                    <span className="font-semibold text-slate-900">
                      {listingPrice !== null ? `₹${listingPrice}` : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Listing gain</span>
                    <span
                      className={`font-semibold ${
                        listingGainPrice >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {listingGainPrice >= 0
                        ? `+₹${listingGainPrice.toFixed(2)} (+${listingGainPercentage.toFixed(2)}%)`
                        : `-₹${Math.abs(listingGainPrice).toFixed(2)} (${listingGainPercentage.toFixed(2)}%)`}
                    </span>
                  </div>
                  {netReturnPerLot !== null && (
                    <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-2 font-medium">
                      <span className="text-slate-700">Net return per lot ({ipo.lotSize || 1} sh)</span>
                      <span
                        className={`font-bold ${
                          netReturnPerLot >= 0 ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {netReturnPerLot >= 0
                          ? `+₹${netReturnPerLot.toLocaleString('en-IN', {
                              maximumFractionDigits: 0,
                            })}`
                          : `-₹${Math.abs(netReturnPerLot).toLocaleString('en-IN', {
                              maximumFractionDigits: 0,
                            })}`}
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Status Action Card (No 'Bidding closed' button for Allotted & Listed - Requirement 7 & 11) */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                {isAllotted
                  ? 'Allotment is declared'
                  : isOpen
                  ? 'Bidding is open'
                  : isClosed
                  ? 'Bidding closed'
                  : isListed
                  ? 'Issue listed'
                  : 'Upcoming issue'}
              </h3>

              {isAllotted || isListed ? (
                <>
                  <div>
                    <Badge variant={isAllotted ? 'brand' : 'slate'} size="sm">
                      {isAllotted ? 'Allotment declared' : 'Trading on exchange'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Check the registrar allotment status, then update or record it against your application.
                  </p>
                  {/* Single action button: Check Allotment (opens Check Allotment modal) */}
                  <div className="pt-1">
                    <Button
                      variant="primary"
                      className="w-full"
                      onClick={() => setIsAllotmentModalOpen(true)}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-1.5" />
                      Check allotment
                    </Button>
                  </div>
                </>
              ) : isOpen ? (
                <>
                  <div>
                    <Badge variant="green" size="sm">
                      Open for bidding
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Submit your IPO application before the bidding window closes.
                  </p>
                  <div className="space-y-2 pt-1">
                    <Button
                      variant="primary"
                      className="w-full"
                      onClick={() => navigate(`/applications/new?ipo=${ipo.id}`)}
                    >
                      <FileText className="w-4 h-4 mr-1.5" />
                      Apply for IPO
                    </Button>
                  </div>
                </>
              ) : isClosed ? (
                <>
                  <div>
                    <Badge variant="amber" size="sm">
                      {ipo.status?.displayName || 'Closed'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Bidding window has closed. Allotment declaration is expected on{' '}
                    <strong>{formatMilestoneDate(ipo.allotmentDate)}</strong>.
                  </p>
                </>
              ) : (
                <>
                  <div>
                    <Badge variant="blue" size="sm">
                      {ipo.status?.displayName || 'Upcoming'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    This issue opens for bidding on{' '}
                    <strong>{formatMilestoneDate(ipo.openDate)}</strong>. Prepare your Demat accounts
                    and funding sources in advance.
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          {/* Registrar Card */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Registrar</h3>

              <div>
                <div className="font-semibold text-slate-900 text-sm">
                  {ipo.registrar || 'Registrar to be announced'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Official allotment verification authority
                </div>
              </div>

              {ipo.registrarUrl ? (
                <a
                  href={ipo.registrarUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-2xs"
                >
                  <span>Open registrar portal</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <div className="text-xs text-slate-400 italic py-1">
                  Portal link will be published once allotment is declared.
                </div>
              )}

              <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Allotment date</span>
                  <span className="font-semibold text-slate-900">
                    {formatMilestoneDate(ipo.allotmentDate)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Declaration status</span>
                  <Badge variant={ipo.isAllotmentDeclared ? 'brand' : 'slate'} size="sm">
                    {ipo.isAllotmentDeclared ? 'Declared' : 'Pending'}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Your Applications Card (Hidden for UPCOMING IPOs) */}
          {!isUpcoming && (
            <Card>
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">Your applications</h3>
                  <Badge variant="slate" size="sm">
                    {appsLoading ? '...' : `${linkedAppsCount} linked`}
                  </Badge>
                </div>

                <div className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
                  <div>
                    <div className="text-2xl font-bold text-slate-900 tracking-tight">
                      {appsLoading ? '—' : linkedAppsCount}
                    </div>
                    <div className="text-xs text-slate-500 font-medium mt-0.5">
                      {linkedAppsCount === 1
                        ? 'Application linked to this IPO'
                        : 'Applications linked to this IPO'}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-slate-200 text-slate-500">
                    <FileText className="w-5 h-5" />
                  </div>
                </div>

                <Button
                  variant="secondary"
                  className="w-full text-xs"
                  onClick={() => setIsAppsModalOpen(true)}
                >
                  View applications
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Bottom Informational Note */}
      {ENABLE_IPO_PREMIUM_DATA && (
      <div className="bg-sky-50 border border-sky-200 rounded-lg p-4 flex items-start gap-3 text-sky-950">
        <Info className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <div className="font-semibold text-sky-900">Market data is informational</div>
          <div className="text-sky-800 leading-relaxed">
            GMP is unofficial and may fluctuate. Neither subscription demand nor GMP guarantees
            allotment or listing day returns. Always conduct due diligence before applying.
          </div>
        </div>
      </div>
      )}

      <CheckAllotmentModal
        ipo={ipo}
        isOpen={isAllotmentModalOpen}
        onClose={() => setIsAllotmentModalOpen(false)}
        onChecked={() => {
          void fetchLinkedApplications();
          void refreshApplications();
        }}
      />

      <IpoApplicationsModal
        ipo={ipo}
        initialApplications={linkedApps}
        isOpen={isAppsModalOpen}
        onClose={() => setIsAppsModalOpen(false)}
        onSelectApplication={(app) => setSelectedDetailApp(app)}
        onApplicationUpdated={() => {
          void fetchLinkedApplications();
          void refreshApplications();
        }}
      />

      <ApplicationDetailModal
        application={selectedDetailApp}
        isOpen={Boolean(selectedDetailApp)}
        onClose={() => setSelectedDetailApp(null)}
        onAllotmentUpdated={() => {
          void refreshApplications();
          void fetchLinkedApplications();
        }}
      />
    </div>
  );
};

export default IpoDetailPage;
