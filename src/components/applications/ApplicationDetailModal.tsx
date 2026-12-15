import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  Info,
  User,
  Landmark,
  TrendingUp,
  CheckCircle2,
  ShieldCheck,
  Clock,
  Loader2,
  Trash2,
  RefreshCw,
  AlertCircle,
  SearchCheck,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { allotmentApi, applicationApi, ipoApi, type AllotmentCheckResult, type ApiError } from '@/services/api';
import { ENABLE_IPO_PREMIUM_DATA } from '@/config/features';
import type { Application } from '@/types';
import { formatINR, formatDate } from '@/utils/formatters';
import { usePrivacy } from '@/context/PrivacyContext';
import { ManualAllotmentModal } from '@/components/applications/ManualAllotmentModal';
import { WhatsAppButton } from '@/components/ui/WhatsAppButton';

interface ApplicationDetailModalProps {
  application: Application | null;
  isOpen: boolean;
  onClose: () => void;
  onDelete?: (application: Application) => void;
  onAllotmentUpdated?: (updatedApp?: Application) => void;
}

export const ApplicationDetailModal: React.FC<ApplicationDetailModalProps> = ({
  application,
  isOpen,
  onClose,
  onDelete,
  onAllotmentUpdated,
}) => {
  const { formatPan } = usePrivacy();
  const [showIpoInfo, setShowIpoInfo] = useState(false);
  const infoPopoverRef = useRef<HTMLDivElement | null>(null);

  const [localApp, setLocalApp] = useState<Application | null>(null);
  const [localAllotmentResult, setLocalAllotmentResult] = useState<AllotmentCheckResult | null>(null);
  const [checkingAllotment, setCheckingAllotment] = useState(false);
  const [allotmentError, setAllotmentError] = useState<string | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [panCopied, setPanCopied] = useState(false);

  const [cmpLoading, setCmpLoading] = useState(false);
  const [liveCmp, setLiveCmp] = useState<{
    currentPrice: number | null;
    currentPercentage: number | null;
  } | null>(null);

  useEffect(() => {
    setShowIpoInfo(false);
    setLocalApp(null);
    setLocalAllotmentResult(null);
    setCheckingAllotment(false);
    setAllotmentError(null);
    setShowManualModal(false);
  }, [isOpen, application?.id]);

  // Close IPO tooltip when clicking outside
  useEffect(() => {
    if (!showIpoInfo) return;
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (infoPopoverRef.current && !infoPopoverRef.current.contains(e.target as Node)) {
        setShowIpoInfo(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [showIpoInfo]);

  const activeApp = localApp ?? application;

  useEffect(() => {
    setLiveCmp(null);
    setCmpLoading(false);

    if (
      !ENABLE_IPO_PREMIUM_DATA ||
      !isOpen ||
      !activeApp?.ipo?.id ||
      activeApp.ipo.status?.code !== 'LISTED'
    ) {
      return;
    }

    let isActive = true;
    setCmpLoading(true);
    ipoApi
      .getIpoCurrentPrice(activeApp.ipo.id)
      .then((res) => {
        if (!isActive || !res?.success || !res.data) return;
        setLiveCmp({
          currentPrice: res.data.currentPrice,
          currentPercentage: res.data.currentPercentage,
        });
      })
      .catch(() => {
        // Ignore gracefully and retain cached value
      })
      .finally(() => {
        if (isActive) {
          setCmpLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [isOpen, activeApp?.ipo?.id, activeApp?.ipo?.status?.code]);

  // Close on Escape key press (let nested ManualAllotmentModal handle Escape first)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !showManualModal) {
        if (showIpoInfo) {
          setShowIpoInfo(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showManualModal, showIpoInfo, onClose]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen || !activeApp) return null;

  const app = activeApp;

  // --- IPO quick-info calculations (tooltip) ---
  const sharePrice =
    app.ipo?.maxPrice != null && app.ipo.maxPrice > 0
      ? Number(app.ipo.maxPrice)
      : app.appliedAmount && app.sharesApplied
      ? Number(app.appliedAmount) / app.sharesApplied
      : 0;

  const lotSize =
    app.ipo?.lotSize ||
    (app.sharesApplied && app.lotsApplied ? Math.round(app.sharesApplied / app.lotsApplied) : 1);

  const minInvestment =
    app.ipo?.minInvestment ?? (lotSize > 0 && sharePrice > 0 ? lotSize * sharePrice : 0);

  const gmpVal = app.ipo?.gmpPrice != null ? Number(app.ipo.gmpPrice) : null;
  const gmpPct =
    app.ipo?.gmpPercentage != null
      ? Number(app.ipo.gmpPercentage)
      : gmpVal != null && sharePrice > 0
      ? (gmpVal / sharePrice) * 100
      : null;

  const listingPrice = app.ipo?.listingPrice ?? null;
  const listingPercentage =
    app.ipo?.listingPercentage != null
      ? app.ipo.listingPercentage
      : listingPrice && sharePrice > 0
      ? ((listingPrice - sharePrice) / sharePrice) * 100
      : null;

  const currentPrice = liveCmp ? liveCmp.currentPrice : (app.ipo?.currentPrice ?? null);
  const rawCurrentPct = liveCmp ? liveCmp.currentPercentage : app.ipo?.currentPercentage;
  const currentPercentage =
    rawCurrentPct != null
      ? rawCurrentPct
      : currentPrice && sharePrice > 0
      ? ((currentPrice - sharePrice) / sharePrice) * 100
      : null;

  // --- Allotment Check & Application Status Resolution ---
  const savedCheck = app.allotmentCheck ?? null;
  const effectiveCheckStatus = localAllotmentResult?.status ?? savedCheck?.status ?? null;
  const hasAllotmentRecord = Boolean(localAllotmentResult || savedCheck);
  const isThirdParty =
    app.applicationType?.code === 'THIRD_PARTY' ||
    app.dematAccount?.holderType?.code === 'THIRD_PARTY';
  const allotmentApplicantName =
    (localAllotmentResult?.applicantName ?? savedCheck?.applicantName ?? '').trim() || null;
  const isIpoAllotmentDeclared = Boolean(
    app.ipo?.isAllotmentDeclared ||
      app.ipo?.status?.code === 'ALLOTTED' ||
      app.ipo?.status?.code === 'LISTED' ||
      localAllotmentResult?.isAllotmentDeclared ||
      hasAllotmentRecord,
  );
  const rawAccountPan = (
    app.panNumber ||
    localAllotmentResult?.pan ||
    (savedCheck?.panNumber && savedCheck.panNumber !== 'PENDING' ? savedCheck.panNumber : '') ||
    app.dematAccount?.panNumber ||
    ''
  )
    .trim()
    .toUpperCase();

  const resolvedSharesAllotted =
    effectiveCheckStatus === 'ALLOTTED'
      ? (localAllotmentResult?.sharesAllotted ?? savedCheck?.sharesAllotted ?? app.sharesAllotted ?? 0)
      : (app.sharesAllotted || 0);

  const isSold = app.salePrice != null && app.salePrice > 0;
  const isClosed = app.status?.code === 'CLOSED';
  const isSettled =
    app.status?.code === 'SETTLED' || app.settlementStatus?.code === 'SETTLED';
  const isAllotmentStage = app.status?.code === 'ALLOTMENT';

  const isAllotted =
    app.status?.code === 'ALLOTTED' ||
    effectiveCheckStatus === 'ALLOTTED' ||
    resolvedSharesAllotted > 0;

  const isPartiallyAllotted = app.status?.code === 'PARTIALLY_ALLOTTED';

  const isNotApplied =
    isAllotmentStage &&
    resolvedSharesAllotted === 0 &&
    (effectiveCheckStatus === 'NOT_APPLIED' || effectiveCheckStatus === 'NOT_FOUND');

  const isRegistrarMissing =
    isAllotmentStage &&
    resolvedSharesAllotted === 0 &&
    (effectiveCheckStatus === 'NOT_AVAILABLE' ||
      (effectiveCheckStatus === 'NOT_DECLARED' &&
        (app.ipo?.status?.code === 'ALLOTTED' || app.ipo?.status?.code === 'LISTED')));

  const isNotAllotted =
    app.status?.code === 'NOT_ALLOTTED' ||
    (isAllotmentStage && effectiveCheckStatus === 'NOT_ALLOTTED' && resolvedSharesAllotted === 0);

  const isAllotmentUnchecked =
    isAllotmentStage &&
    resolvedSharesAllotted === 0 &&
    !isNotAllotted &&
    !isNotApplied &&
    !isRegistrarMissing &&
    (!hasAllotmentRecord || effectiveCheckStatus === 'NOT_DECLARED');

  const statusCode = (app.status?.code || '').toUpperCase();
  const isPendingOrAllotmentTooltipStatus =
    !isClosed &&
    !isSettled &&
    (statusCode === 'PENDING' ||
      statusCode === 'ALLOTMENT' ||
      statusCode === 'ALLOTTED' ||
      statusCode === 'PARTIALLY_ALLOTTED' ||
      statusCode === 'NOT_ALLOTTED');

  const showListingFieldsInTooltip =
    ENABLE_IPO_PREMIUM_DATA &&
    !isPendingOrAllotmentTooltipStatus &&
    (app.ipo?.status?.code === 'LISTED' ||
      statusCode === 'LISTED' ||
      isSettled ||
      isClosed ||
      listingPrice != null ||
      currentPrice != null);

  // --- Financial Calculations ---
  const sellPrice = app.salePrice ?? null;
  const sellGainPercent =
    sellPrice != null && sharePrice > 0
      ? ((sellPrice - sharePrice) / sharePrice) * 100
      : null;

  const investedAmount =
    resolvedSharesAllotted > 0 && (app.allottedAmount || 0) === 0 && sharePrice > 0
      ? Number((resolvedSharesAllotted * sharePrice).toFixed(2))
      : app.allottedAmount || 0;

  const realizedProfit =
    app.grossProfit != null
      ? app.grossProfit
      : isSold && resolvedSharesAllotted > 0
      ? Number(((resolvedSharesAllotted * (sellPrice || 0)) - investedAmount).toFixed(2))
      : 0;

  const realizedReceivedAmount =
    app.grossRevenue != null
      ? app.grossRevenue
      : isSold && resolvedSharesAllotted > 0
      ? Number((investedAmount + realizedProfit).toFixed(2))
      : 0;

  const commissionRupees =
    app.commissionAmount != null
      ? app.commissionAmount
      : realizedProfit > 0 && (app.commissionRate || 0) > 0
      ? Number(((realizedProfit * (app.commissionRate || 0)) / 100).toFixed(2))
      : 0;

  const netProfit =
    app.netProfit != null
      ? app.netProfit
      : Number((realizedProfit - commissionRupees).toFixed(2));

  const netReceivableAmount =
    isSold && resolvedSharesAllotted > 0
      ? Number((realizedReceivedAmount - commissionRupees).toFixed(2))
      : 0;

  const roiPercent =
    app.roiPercentage != null
      ? app.roiPercentage
      : investedAmount > 0 && isSold
      ? (netProfit / investedAmount) * 100
      : null;

  const heldCurrentValue =
    currentPrice != null && resolvedSharesAllotted > 0
      ? resolvedSharesAllotted * currentPrice
      : null;

  const heldUnrealizedGain =
    heldCurrentValue != null ? heldCurrentValue - investedAmount : null;
  const heldUnrealizedPct =
    heldUnrealizedGain != null && investedAmount > 0
      ? (heldUnrealizedGain / investedAmount) * 100
      : null;

  const handleCheckAllotment = async (force = false) => {
    if (checkingAllotment) return;
    setCheckingAllotment(true);
    setAllotmentError(null);
    try {
      const res = await allotmentApi.checkApplicationAllotment(app.id, force);
      if (res?.success && res.data) {
        const result = res.data;
        setLocalAllotmentResult(result);

        if (result.status === 'ALLOTTED' || result.status === 'NOT_ALLOTTED') {
          try {
            const appRes = await applicationApi.getApplicationById(app.id);
            if (appRes?.success && appRes.data) {
              const mergedApp: Application = {
                ...app,
                ...appRes.data,
                ipo: appRes.data.ipo ?? app.ipo,
                dematAccount: appRes.data.dematAccount ?? app.dematAccount,
                fundingSource: appRes.data.fundingSource ?? app.fundingSource,
              };
              setLocalApp(mergedApp);
              onAllotmentUpdated?.(mergedApp);
            } else {
              onAllotmentUpdated?.();
            }
          } catch {
            onAllotmentUpdated?.();
          }
        }
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setAllotmentError(apiErr?.message || 'Unable to verify allotment right now.');
    } finally {
      setCheckingAllotment(false);
    }
  };

  const renderStatusBadge = () => {
    if (isClosed) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-800 border border-purple-200">
          Closed
        </span>
      );
    }
    if (isSettled) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
          Settled
        </span>
      );
    }
    if (isAllotmentStage) {
      if (isAllotted) {
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200">
            Allotted
          </span>
        );
      }
      if (isNotAllotted) {
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            Not Allotted
          </span>
        );
      }
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
          Allotted / Not Allotted
        </span>
      );
    }
    if (statusCode === 'LISTED' || (isAllotted && app.ipo?.status?.code === 'LISTED')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
          Listed
        </span>
      );
    }
    if (isAllotted) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200">
          Allotted
        </span>
      );
    }
    if (isPartiallyAllotted) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
          Partial
        </span>
      );
    }
    if (isNotAllotted) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          Not Allotted
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
        Pending
      </span>
    );
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200/90 shadow-2xl w-full max-w-xl max-h-[92dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          {/* ================= MODAL HEADER ================= */}
          <div className="relative z-20 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200/80 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-50/90 to-white">
            <div className="min-w-0 flex-1">
              <div ref={infoPopoverRef} className="relative inline-flex items-center gap-1.5 max-w-full">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
                  {app.ipo?.companyName || 'IPO Application'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIpoInfo((prev) => !prev)}
                  aria-expanded={showIpoInfo}
                  aria-label="IPO quick info"
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-full border transition-colors shrink-0 cursor-pointer ${
                    showIpoInfo
                      ? 'bg-[#0e4b3e] text-white border-[#0e4b3e]'
                      : 'bg-slate-100 text-slate-500 border-slate-200 hover:text-[#0e4b3e] hover:border-emerald-300'
                  }`}
                >
                  <Info className="w-3 h-3" />
                </button>

                {/* Floating Tooltip Popover */}
                {showIpoInfo && (
                  <div
                    role="tooltip"
                    className="absolute left-0 top-full mt-2 w-64 sm:w-72 z-40 rounded-xl bg-white border border-slate-200 shadow-xl p-3.5 text-xs animate-in fade-in zoom-in-95 duration-100"
                  >
                    <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        IPO Details
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-[#0e4b3e] border border-emerald-200">
                        {app.ipo?.ipoType?.displayName || 'Main Board'}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Offer Price</span>
                        <span className="font-bold text-slate-900 font-mono">
                          {sharePrice > 0 ? formatINR(sharePrice) : '—'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Lot Size</span>
                        <span className="font-semibold text-slate-900">
                          {lotSize} shares{minInvestment > 0 ? ` (${formatINR(minInvestment)})` : ''}
                        </span>
                      </div>

                      {ENABLE_IPO_PREMIUM_DATA && isPendingOrAllotmentTooltipStatus && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">GMP</span>
                          {gmpVal != null ? (
                            <span
                              className={`font-bold font-mono ${
                                gmpVal > 0 || (gmpPct != null && gmpPct > 0)
                                  ? 'text-emerald-700'
                                  : gmpVal < 0 || (gmpPct != null && gmpPct < 0)
                                    ? 'text-rose-600'
                                    : 'text-slate-900'
                              }`}
                            >
                              {formatINR(gmpVal)}
                              {gmpPct != null && (
                                <span className="ml-1 text-[11px] font-semibold">
                                  ({gmpPct > 0 ? '+' : ''}
                                  {gmpPct.toFixed(1)}%)
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </div>
                      )}

                      {showListingFieldsInTooltip && (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Listing Price</span>
                            {listingPrice != null ? (
                              <span className="font-bold text-slate-900 font-mono">
                                {formatINR(listingPrice)}
                                {listingPercentage != null && (
                                  <span
                                    className={`ml-1 text-[11px] ${
                                      listingPercentage >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                    }`}
                                  >
                                    ({listingPercentage >= 0 ? '+' : ''}
                                    {listingPercentage.toFixed(1)}%)
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-slate-400">Awaiting listing</span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Current Price</span>
                            {cmpLoading ? (
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                Fetching...
                              </span>
                            ) : currentPrice != null ? (
                              <span className="font-bold text-slate-900 font-mono">
                                {formatINR(currentPrice)}
                                {currentPercentage != null && (
                                  <span
                                    className={`ml-1 text-[11px] ${
                                      currentPercentage >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                    }`}
                                  >
                                    ({currentPercentage >= 0 ? '+' : ''}
                                    {currentPercentage.toFixed(1)}%)
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {(app.ipo?.id ?? app.ipoId) && (
                      <Link
                        to={`/ipos/${app.ipo?.id ?? app.ipoId}`}
                        onClick={() => {
                          setShowIpoInfo(false);
                          onClose();
                        }}
                        className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-[#0e4b3e] hover:underline"
                      >
                        <span>View IPO Details</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[11px] text-slate-500">
                <span>{app.ipo?.ipoType?.displayName || 'Main Board'}</span>
                {app.ipo?.symbol && (
                  <>
                    <span>·</span>
                    <span className="font-medium text-slate-600">{app.ipo.symbol}</span>
                  </>
                )}
                {app.createdAt && (
                  <>
                    <span>·</span>
                    <span>{formatDate(app.createdAt)}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {renderStatusBadge()}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>

          {/* ================= MODAL BODY ================= */}
          <div className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-4">
            {/* ---------- SECTION 1: APPLICATION DETAILS ---------- */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Application Details
                </h3>
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                  {app.category?.displayName || app.category?.code || 'Retail'}
                </span>
              </div>

              {/* Demat & Funding Pair */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50/80 border border-slate-200/80">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#0e4b3e] border border-emerald-200/70 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Account Holder
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {app.dematAccount?.holderName || '—'}
                    </div>
                    {isThirdParty && isIpoAllotmentDeclared && allotmentApplicantName && (
                      <div className="text-[11px] font-semibold text-[#0e4b3e] truncate mt-0.5">
                        Applicant: {allotmentApplicantName}
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5 flex-wrap">
                      <span>{app.dematAccount?.holderType?.displayName || 'Self'}</span>
                      {rawAccountPan && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(rawAccountPan);
                              setPanCopied(true);
                              setTimeout(() => setPanCopied(false), 1500);
                            } catch {
                              // ignore clipboard error
                            }
                          }}
                          title={panCopied ? 'Copied!' : `Copy PAN ${rawAccountPan}`}
                          aria-label={panCopied ? 'PAN copied' : 'Copy PAN'}
                          className={`inline-flex items-center gap-1 font-mono font-semibold transition-colors cursor-pointer ${
                            panCopied
                              ? 'text-emerald-700'
                              : 'text-slate-700 hover:text-[#0e4b3e]'
                          }`}
                        >
                          <span>· {formatPan(rawAccountPan)}</span>
                          {panCopied ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-400" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50/80 border border-slate-200/80">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center shrink-0">
                    <Landmark className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Funding Source
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {app.fundingSource?.displayLabel || app.fundingSource?.investorName || '—'}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {app.fundingSource?.bank?.displayName || 'Bank'} ·{' '}
                      {app.fundingSource?.fundingMethod?.displayName || 'UPI'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Structured Bid & Allocation Strip */}
              <div className="grid grid-cols-3 rounded-xl border border-slate-200 bg-white divide-x divide-slate-100">
                <div className="p-3 min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Applied
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-slate-900 font-mono mt-0.5 truncate">
                    {formatINR(app.appliedAmount)}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {app.lotsApplied} {app.lotsApplied === 1 ? 'Lot' : 'Lots'} · {app.sharesApplied} shares
                  </div>
                </div>

                <div className="p-3 min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Allotted
                  </div>
                  {resolvedSharesAllotted > 0 ? (
                    <>
                      <div className="text-xs sm:text-sm font-bold text-emerald-700 mt-0.5 truncate">
                        {resolvedSharesAllotted} shares
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono truncate">
                        {formatINR(investedAmount)}
                      </div>
                    </>
                  ) : isNotApplied ? (
                    <>
                      <div className="text-xs sm:text-sm font-bold text-slate-600 mt-0.5 truncate">
                        Not Applied
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">No registrar record</div>
                    </>
                  ) : isRegistrarMissing ? (
                    <>
                      <div className="text-xs sm:text-sm font-bold text-amber-700 mt-0.5 truncate">
                        Not Found
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">Manual check</div>
                    </>
                  ) : isAllotmentUnchecked ? (
                    <>
                      <div className="text-xs sm:text-sm font-semibold text-amber-700 mt-0.5 truncate">
                        Unchecked
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">Verify allotment</div>
                    </>
                  ) : isNotAllotted || (isClosed && !isSold) ? (
                    <>
                      <div className="text-xs sm:text-sm font-bold text-rose-600 mt-0.5 truncate">
                        Not Allotted
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">0 shares</div>
                    </>
                  ) : (
                    <>
                      <div className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5 truncate">
                        Pending
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">Awaiting result</div>
                    </>
                  )}
                </div>

                <div className="p-3 min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Commission
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-slate-900 font-mono mt-0.5 truncate">
                    {app.commissionRate != null ? `${app.commissionRate}%` : '0%'}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {app.saleDate ? `Sold ${formatDate(app.saleDate)}` : 'Profit share'}
                  </div>
                </div>
              </div>
            </div>

            {/* Inline Allotment Error Banner */}
            {allotmentError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 flex items-center justify-between gap-2 text-xs text-rose-700">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="truncate">{allotmentError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCheckAllotment(true)}
                  disabled={checkingAllotment}
                  className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 font-semibold hover:bg-rose-100 shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* ---------- SECTION 2: FINANCIAL SUMMARY / ALLOTMENT ACTION ---------- */}
            {isSold && resolvedSharesAllotted > 0 ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Financial Summary
                    </h3>
                  </div>
                  {roiPercent != null && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                        roiPercent >= 0
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {roiPercent >= 0 ? '+' : ''}
                      {roiPercent.toFixed(1)}% ROI
                    </span>
                  )}
                </div>

                {/* Featured Outcome Banner */}
                <div className="rounded-xl bg-[#06261f] text-white p-4 border border-[#0d3f34] grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
                      Net Profit
                    </div>
                    <div
                      className={`text-lg sm:text-xl font-extrabold font-mono mt-0.5 ${
                        netProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {netProfit >= 0 ? '+' : ''}
                      {formatINR(netProfit, { showDecimals: true })}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
                      Net Receivable
                    </div>
                    <div className="text-lg sm:text-xl font-extrabold font-mono text-white mt-0.5">
                      {formatINR(netReceivableAmount, { showDecimals: true })}
                    </div>
                  </div>
                </div>

                {/* Compact Financial Ledger */}
                <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 text-xs">
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-slate-500">Invested Capital</span>
                    <span className="font-bold text-slate-900 font-mono">
                      {formatINR(investedAmount)}
                    </span>
                  </div>

                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-slate-500">Sell Price</span>
                    <span className="font-bold text-slate-900 font-mono">
                      {formatINR(sellPrice!, { showDecimals: true })}
                      {sellGainPercent != null && (
                        <span
                          className={`ml-1.5 text-[11px] font-semibold ${
                            sellGainPercent >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          ({sellGainPercent >= 0 ? '+' : ''}
                          {sellGainPercent.toFixed(1)}%)
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-slate-500">Gross Profit</span>
                    <span
                      className={`font-bold font-mono ${
                        realizedProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {realizedProfit >= 0 ? '+' : ''}
                      {formatINR(realizedProfit, { showDecimals: true })}
                    </span>
                  </div>

                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-slate-500">
                      Commission ({app.commissionRate || 0}%)
                    </span>
                    <span className="font-bold text-amber-700 font-mono">
                      {commissionRupees > 0 ? '−' : ''}
                      {formatINR(commissionRupees, { showDecimals: true })}
                    </span>
                  </div>
                </div>
              </div>
            ) : isNotApplied ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900">Not Applied</div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      No application record found for this PAN on the registrar portal.
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCheckAllotment(true)}
                  disabled={checkingAllotment}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingAllotment ? 'animate-spin' : ''}`} />
                  <span>Recheck</span>
                </button>
              </div>
            ) : isRegistrarMissing ? (
              <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900">
                      Allotment Not Found in Registrar
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Add your allotted shares manually or retry checking registrar data.
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowManualModal(true)}
                    disabled={checkingAllotment}
                    className="flex-1 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0e4b3e] hover:bg-[#0b382e] text-white transition-colors cursor-pointer"
                  >
                    Add Manual Allotment
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCheckAllotment(true)}
                    disabled={checkingAllotment}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingAllotment ? 'animate-spin' : ''}`} />
                    <span>Recheck</span>
                  </button>
                </div>
              </div>
            ) : isAllotmentUnchecked ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                    <SearchCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">
                      Allotment Not Checked Yet
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Applied {formatINR(app.appliedAmount)} · Check registrar result
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCheckAllotment(false)}
                  disabled={checkingAllotment}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0e4b3e] hover:bg-[#0b382e] text-white disabled:opacity-60 transition-colors shrink-0 cursor-pointer"
                >
                  {checkingAllotment ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Checking...</span>
                    </>
                  ) : (
                    <span>Check Allotment</span>
                  )}
                </button>
              </div>
            ) : isAllotted && resolvedSharesAllotted > 0 ? (
              <div className="rounded-xl bg-[#e8f5ee] border border-emerald-200 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0e4b3e] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">
                      Held Capital · {formatINR(investedAmount)}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {resolvedSharesAllotted} shares allotted · awaiting sale
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {ENABLE_IPO_PREMIUM_DATA && (cmpLoading || heldCurrentValue != null) && (
                    <div className="text-right">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                        Current Value
                      </div>
                      {cmpLoading ? (
                        <div className="flex items-center justify-end gap-1 text-xs text-slate-500 mt-0.5">
                          <Loader2 className="w-3 h-3 animate-spin text-[#0e4b3e]" />
                          <span>Fetching...</span>
                        </div>
                      ) : (
                        <div>
                          <div className="text-sm font-bold text-[#0e4b3e] font-mono">
                            {formatINR(heldCurrentValue!)}
                          </div>
                          {heldUnrealizedGain != null && heldUnrealizedPct != null && (
                            <div
                              className={`text-[10px] font-semibold font-mono ${
                                heldUnrealizedGain >= 0 ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              {heldUnrealizedGain >= 0 ? '+' : ''}
                              {formatINR(heldUnrealizedGain)} ({heldUnrealizedPct >= 0 ? '+' : ''}
                              {heldUnrealizedPct.toFixed(1)}%)
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {isAllotmentStage && (
                    <button
                      type="button"
                      onClick={() => void handleCheckAllotment(true)}
                      disabled={checkingAllotment}
                      title="Recheck allotment"
                      aria-label="Recheck allotment"
                      className="p-1.5 rounded-lg border border-emerald-200 bg-white text-slate-500 hover:text-[#0e4b3e] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingAllotment ? 'animate-spin text-[#0e4b3e]' : ''}`} />
                    </button>
                  )}
                </div>
              </div>
            ) : isNotAllotted || (isClosed && !isSold) ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-900">Not Allotted</span> ·{' '}
                    {formatINR(app.appliedAmount)} unblocked/refunded
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-bold text-slate-700 font-mono">₹0 P&amp;L</span>
                  {isAllotmentStage && (
                    <button
                      type="button"
                      onClick={() => void handleCheckAllotment(true)}
                      disabled={checkingAllotment}
                      title="Recheck allotment"
                      aria-label="Recheck allotment"
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingAllotment ? 'animate-spin text-[#0e4b3e]' : ''}`} />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-900">Blocked Capital</span> ·{' '}
                    Awaiting allotment
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-900 font-mono shrink-0">
                  {formatINR(app.appliedAmount)}
                </span>
              </div>
            )}
          </div>

          {/* ================= MODAL FOOTER ================= */}
          <div className="px-4 py-3 sm:px-6 sm:py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5 sm:gap-4">
            <div className="w-full sm:w-auto flex flex-col sm:flex-row items-center gap-2">
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(app)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl sm:rounded-lg text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Application</span>
                </button>
              )}
              <WhatsAppButton
                application={app}
                effectiveCheckStatus={effectiveCheckStatus}
                allottedCount={resolvedSharesAllotted}
                applicantName={localAllotmentResult?.applicantName ?? savedCheck?.applicantName}
                variant="pill"
                className="w-full sm:w-auto"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2 rounded-xl sm:rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {/* Nested Manual Allotment Modal when Registrar Record Not Found */}
      <ManualAllotmentModal
        isOpen={showManualModal}
        application={app}
        onClose={() => setShowManualModal(false)}
        onSuccess={(updatedApp) => {
          setLocalAllotmentResult(null);
          setAllotmentError(null);
          if (updatedApp) {
            const mergedApp: Application = {
              ...app,
              ...updatedApp,
              ipo: updatedApp.ipo ?? app.ipo,
              dematAccount: updatedApp.dematAccount ?? app.dematAccount,
              fundingSource: updatedApp.fundingSource ?? app.fundingSource,
            };
            setLocalApp(mergedApp);
            onAllotmentUpdated?.(mergedApp);
          } else {
            onAllotmentUpdated?.();
          }
        }}
      />
    </>
  );
};

export default ApplicationDetailModal;
