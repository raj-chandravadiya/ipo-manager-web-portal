import React, { useState, useEffect } from 'react';
import {
  X,
  Building2,
  UserCheck,
  TrendingUp,
  Receipt,
  Copy,
  Check,
  CheckCircle2,
  Banknote,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { ipoApi } from '@/services/api';
import type { Application } from '@/types';
import { formatINR, formatDate, maskPAN } from '@/utils/formatters';

interface ApplicationDetailModalProps {
  application: Application | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ApplicationDetailModal: React.FC<ApplicationDetailModalProps> = ({
  application,
  isOpen,
  onClose,
}) => {
  const [copiedRef, setCopiedRef] = useState(false);
  const [cmpLoading, setCmpLoading] = useState(false);
  const [liveCmp, setLiveCmp] = useState<{
    currentPrice: number | null;
    currentPercentage: number | null;
  } | null>(null);

  useEffect(() => {
    setLiveCmp(null);
    setCmpLoading(false);

    if (!isOpen || !application?.ipo?.id || application.ipo.status?.code !== 'LISTED') {
      return;
    }

    let isActive = true;
    setCmpLoading(true);
    ipoApi
      .getIpoCurrentPrice(application.ipo.id)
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
  }, [isOpen, application?.ipo?.id, application?.ipo?.status?.code]);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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

  if (!isOpen || !application) return null;

  const app = application;

  // Handle Copy Reference Number
  const handleCopyRef = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (app.referenceNumber) {
      navigator.clipboard.writeText(app.referenceNumber);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    }
  };

  // --- Category 1: IPO Calculations ---
  const sharePrice =
    app.ipo?.maxPrice != null && app.ipo.maxPrice > 0
      ? app.ipo.maxPrice
      : app.appliedAmount && app.sharesApplied
      ? app.appliedAmount / app.sharesApplied
      : 0;

  const lotSize =
    app.ipo?.lotSize ||
    (app.sharesApplied && app.lotsApplied ? Math.round(app.sharesApplied / app.lotsApplied) : 1);

  const minInvestment =
    app.ipo?.minInvestment ?? (lotSize > 0 && sharePrice > 0 ? lotSize * sharePrice : 0);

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

  // --- Category 2: Application Values ---
  const isAllotted =
    app.status?.code === 'ALLOTTED' ||
    (app.sharesAllotted != null && app.sharesAllotted > 0);
  const isPartiallyAllotted = app.status?.code === 'PARTIALLY_ALLOTTED';
  const isNotAllotted =
    app.status?.code === 'NOT_ALLOTTED' ||
    (app.status?.code === 'ALLOTMENT' && (app.sharesAllotted || 0) === 0);
  const isClosed = app.status?.code === 'CLOSED';
  const isSettled =
    app.status?.code === 'SETTLED' || app.settlementStatus?.code === 'SETTLED';

  // --- Category 3: Financial Calculations (pre-calculated or derived directly) ---
  const isSold = app.salePrice != null && app.salePrice > 0;
  const sellPrice = app.salePrice ?? null;
  const sellGainPercent =
    sellPrice != null && sharePrice > 0
      ? ((sellPrice - sharePrice) / sharePrice) * 100
      : null;

  const investedAmount = app.allottedAmount || 0;

  // Realized Profit / Loss (Gross)
  const realizedProfit =
    app.grossProfit != null
      ? app.grossProfit
      : isSold && (app.sharesAllotted || 0) > 0
      ? Number(((app.sharesAllotted * (sellPrice || 0)) - investedAmount).toFixed(2))
      : 0;

  // Realized Received Amount (Invested + Realized Profit = Gross Revenue)
  const realizedReceivedAmount =
    app.grossRevenue != null
      ? app.grossRevenue
      : isSold && (app.sharesAllotted || 0) > 0
      ? Number((investedAmount + realizedProfit).toFixed(2))
      : 0;

  // Commission in Rupees
  const commissionRupees =
    app.commissionAmount != null
      ? app.commissionAmount
      : realizedProfit > 0 && (app.commissionRate || 0) > 0
      ? Number(((realizedProfit * (app.commissionRate || 0)) / 100).toFixed(2))
      : 0;

  // Net Profit (Realized Profit/Loss - Commission)
  const netProfit =
    app.netProfit != null
      ? app.netProfit
      : Number((realizedProfit - commissionRupees).toFixed(2));

  // Net Receivable Amount (Realized Received Amount - Commission)
  // which equals investedAmount + netProfit
  const netReceivableAmount =
    isSold && (app.sharesAllotted || 0) > 0
      ? Number((realizedReceivedAmount - commissionRupees).toFixed(2))
      : 0;

  const roiPercent =
    app.roiPercentage != null
      ? app.roiPercentage
      : investedAmount > 0 && isSold
      ? (netProfit / investedAmount) * 100
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200/90 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================= MODAL HEADER ================= */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4 bg-gradient-to-r from-slate-50/90 to-white">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#0e4b3e] text-white flex items-center justify-center font-bold text-lg shadow-sm flex-shrink-0">
              {app.ipo?.companyName ? app.ipo.companyName.charAt(0).toUpperCase() : 'I'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                  {app.ipo?.companyName || 'IPO Application'}
                </h2>
                {app.ipo?.symbol && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                    {app.ipo.symbol}
                  </span>
                )}
                <span className="text-xs font-medium px-2 py-0.5 rounded bg-emerald-50 text-[#0e4b3e] border border-emerald-200">
                  {app.ipo?.ipoType?.displayName || 'Main Board'}
                </span>
              </div>

              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-mono font-medium text-slate-500">
                  Ref: {app.referenceNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyRef}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
                  title="Copy reference number"
                >
                  {copiedRef ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-sans text-emerald-600 font-semibold">
                      <Check className="w-3.5 h-3.5" /> Copied
                    </span>
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Status Badge */}
            {isClosed ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-800 border border-purple-200">
                Closed
              </span>
            ) : isSettled ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                Settled
              </span>
            ) : app.status?.code === 'LISTED' || app.ipo?.status?.code === 'LISTED' ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
                Listed
              </span>
            ) : isAllotted ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200">
                Allotted ({app.sharesAllotted} shares)
              </span>
            ) : isPartiallyAllotted ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                Partially Allotted
              </span>
            ) : isNotAllotted ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                Not Allotted
              </span>
            ) : (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                Pending Allotment
              </span>
            )}

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ================= MODAL BODY ================= */}
        <div className="overflow-y-auto px-6 py-6 space-y-6">
          {/* Key Financial Highlights Strip (If Allotted/Sold) */}
          {isSold && (app.sharesAllotted || 0) > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-gradient-to-br from-slate-900 to-slate-800 p-4 rounded-xl text-white shadow-sm">
              <div className="space-y-0.5">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Invested
                </span>
                <div className="text-base sm:text-lg font-bold font-mono">
                  {formatINR(investedAmount)}
                </div>
                <div className="text-[11px] text-slate-400">
                  {app.sharesAllotted} shares @ {formatINR(sharePrice)}
                </div>
              </div>

              <div className="space-y-0.5">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Realized Return
                </span>
                <div
                  className={`text-base sm:text-lg font-bold font-mono ${
                    realizedProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {realizedProfit >= 0 ? '+' : ''}
                  {formatINR(realizedProfit, { showDecimals: true })}
                </div>
                <div className="text-[11px] text-slate-400">
                  {sellGainPercent != null ? `${sellGainPercent >= 0 ? '+' : ''}${sellGainPercent.toFixed(1)}% vs offer` : 'Gross gain'}
                </div>
              </div>

              <div className="space-y-0.5">
                <span className="text-[11px] font-medium text-emerald-300 uppercase tracking-wider">
                  Net Profit
                </span>
                <div
                  className={`text-base sm:text-lg font-bold font-mono ${
                    netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {netProfit >= 0 ? '+' : ''}
                  {formatINR(netProfit, { showDecimals: true })}
                </div>
                <div className="text-[11px] text-emerald-300/80">
                  {roiPercent != null ? `${roiPercent >= 0 ? '+' : ''}${roiPercent.toFixed(1)}% ROI` : 'After commission'}
                </div>
              </div>

              <div className="space-y-0.5 bg-emerald-950/60 border border-emerald-500/30 p-2.5 rounded-lg">
                <span className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider">
                  Net Receivable
                </span>
                <div className="text-base sm:text-lg font-extrabold font-mono text-emerald-300">
                  {formatINR(netReceivableAmount, { showDecimals: true })}
                </div>
                <div className="text-[10px] text-emerald-200/70">
                  Direct capital return
                </div>
              </div>
            </div>
          ) : isAllotted ? (
            <div className="bg-[#e8f5ee] border border-emerald-200 rounded-xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-100 text-[#0e4b3e] flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Allotment Confirmed · {app.sharesAllotted} Shares
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Invested capital: <span className="font-semibold">{formatINR(investedAmount)}</span>. Shares currently held in Demat account.
                  </p>
                </div>
              </div>
              {(cmpLoading || currentPrice != null) && (
                <div className="text-right">
                  <div className="text-xs text-slate-500 font-medium">Current Market Value</div>
                  <div className="text-base font-bold text-[#0e4b3e] font-mono flex items-center justify-end gap-1.5">
                    {cmpLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0e4b3e]" />
                        <span className="text-xs font-medium text-slate-500 font-sans">Fetching...</span>
                      </>
                    ) : (
                      formatINR((app.sharesAllotted || 0) * (currentPrice ?? 0))
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : isNotAllotted ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Allotment Not Received
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Applied capital of <span className="font-semibold">{formatINR(app.appliedAmount)}</span> is unblocked/refunded to funding source. Zero net loss.
                </p>
              </div>
            </div>
          ) : null}

          {/* ================= CATEGORY 1: IPO DETAILS ================= */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  IPO Details
                </h3>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                Market & Issue Parameters
              </span>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {/* 1. IPO Name */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  IPO Name
                </span>
                <div className="text-sm font-bold text-slate-900 leading-tight">
                  {app.ipo?.companyName || '—'}
                </div>
                <div className="text-xs text-slate-500">
                  {app.ipo?.symbol ? `${app.ipo.symbol} · ` : ''}
                  {app.ipo?.ipoType?.displayName || 'Main Board'}
                </div>
              </div>

              {/* 5. Share Price */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Share Price (Offer Price)
                </span>
                <div className="text-sm font-bold text-slate-900 font-mono">
                  {sharePrice > 0 ? formatINR(sharePrice) : '—'}
                </div>
                <div className="text-xs text-slate-500">
                  Cut-off issue price per share
                </div>
              </div>

              {/* 6. Minimum Investment */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Minimum Investment
                </span>
                <div className="text-sm font-bold text-slate-900 font-mono">
                  {minInvestment > 0 ? formatINR(minInvestment) : '—'}
                </div>
                <div className="text-xs text-slate-500">
                  1 Lot = {lotSize} shares
                </div>
              </div>

              {/* 10. Listing Price & Percentage */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Listing Price & Gain
                </span>
                {listingPrice != null ? (
                  <div>
                    <div className="text-sm font-bold text-slate-900 font-mono flex items-center gap-1.5">
                      <span>{formatINR(listingPrice)}</span>
                      {listingPercentage != null && (
                        <span
                          className={`text-xs font-semibold px-1.5 py-0.2 rounded ${
                            listingPercentage >= 0
                              ? 'text-emerald-700 bg-emerald-50'
                              : 'text-rose-700 bg-rose-50'
                          }`}
                        >
                          {listingPercentage >= 0 ? '+' : ''}
                          {listingPercentage.toFixed(2)}%
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {app.ipo?.listingDate ? `Listed on ${formatDate(app.ipo.listingDate)}` : 'Listing day return'}
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-sm font-medium text-slate-400">
                      Awaiting listing
                    </div>
                    <div className="text-xs text-slate-400">
                      {app.ipo?.listingDate ? `Listing: ${formatDate(app.ipo.listingDate)}` : 'Listing date not declared'}
                    </div>
                  </div>
                )}
              </div>

              {/* 11. Current Price & Percentage */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1">
                  <span>Current Price & Gain</span>
                  {cmpLoading && <Loader2 className="w-3 h-3 animate-spin text-slate-400" />}
                </span>
                {cmpLoading ? (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 py-0.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Fetching live price...</span>
                  </div>
                ) : currentPrice != null ? (
                  <div>
                    <div className="text-sm font-bold text-slate-900 font-mono flex items-center gap-1.5">
                      <span>{formatINR(currentPrice)}</span>
                      {currentPercentage != null && (
                        <span
                          className={`text-xs font-semibold px-1.5 py-0.2 rounded ${
                            currentPercentage >= 0
                              ? 'text-emerald-700 bg-emerald-50'
                              : 'text-rose-700 bg-rose-50'
                          }`}
                        >
                          {currentPercentage >= 0 ? '+' : ''}
                          {currentPercentage.toFixed(2)}%
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      vs Offer Price ({formatINR(sharePrice)})
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-sm font-medium text-slate-400">—</div>
                    <div className="text-xs text-slate-400">Live price not declared</div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ================= CATEGORY 2: APPLICATION DETAILS ================= */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-sky-700" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Application Details
                </h3>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                Bid, Holder & Allocation Profile
              </span>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {/* 2. Account Holder Name */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Account Holder Name
                </span>
                <div className="text-sm font-bold text-slate-900">
                  {app.dematAccount?.holderName || '—'}
                </div>
                <div className="text-xs text-slate-500">
                  {app.dematAccount?.holderType?.displayName || 'Self'}
                  {app.dematAccount?.panNumber ? ` · ${maskPAN(app.dematAccount.panNumber)}` : ''}
                </div>
              </div>

              {/* 3. Funding Source Name */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Funding Source Name
                </span>
                <div className="text-sm font-bold text-slate-900 truncate">
                  {app.fundingSource?.displayLabel || app.fundingSource?.investorName || '—'}
                </div>
                <div className="text-xs text-slate-500">
                  {app.fundingSource?.bank?.displayName || 'Bank'} · {app.fundingSource?.fundingMethod?.displayName || 'UPI'}
                </div>
              </div>

              {/* 4. Category */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Category (Quota)
                </span>
                <div className="text-sm font-bold text-slate-900">
                  {app.category?.displayName || app.category?.code || 'Retail'}
                </div>
                <div className="text-xs text-slate-500">
                  {app.applicationType?.displayName || 'Normal application'}
                </div>
              </div>

              {/* 8. Applied Lots / Shares */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Applied Lots / Shares
                </span>
                <div className="text-sm font-bold text-slate-900">
                  {app.lotsApplied} {app.lotsApplied === 1 ? 'Lot' : 'Lots'} ({app.sharesApplied} Shares)
                </div>
                <div className="text-xs text-slate-500">
                  Applied Capital: {formatINR(app.appliedAmount)}
                </div>
              </div>

              {/* 9. Allotted Shares */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Allotted Shares
                </span>
                <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <span className={app.sharesAllotted > 0 ? 'text-emerald-700' : 'text-slate-800'}>
                    {app.sharesAllotted || 0} Shares
                  </span>
                  {app.sharesAllotted > 0 && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.2 bg-emerald-50 text-emerald-700 rounded border border-emerald-200">
                      Confirmed
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  Allotted Capital: {formatINR(app.allottedAmount || 0)}
                </div>
              </div>

              {/* 7. Commission */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Commission Rate
                </span>
                <div className="text-sm font-bold text-slate-900 font-mono">
                  {app.commissionRate != null ? `${app.commissionRate}%` : '0%'}
                </div>
                <div className="text-xs text-slate-500">
                  Agreed profit sharing percentage
                </div>
              </div>

              {/* 13. Sell Date */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Sell Date
                </span>
                <div className="text-sm font-bold text-slate-900">
                  {app.saleDate ? formatDate(app.saleDate) : 'Not sold yet'}
                </div>
                <div className="text-xs text-slate-500">
                  {app.saleDate ? 'Market execution date' : 'Awaiting exit order'}
                </div>
              </div>
            </div>
          </div>

          {/* ================= CATEGORY 3: FINANCIALS ================= */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Financials & Realized Returns
                </h3>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                P&amp;L, Commission &amp; Settlement
              </span>
            </div>

            <div className="p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {/* 12. Sell Price and Percentage */}
                <div className="space-y-1 p-3 rounded-lg bg-slate-50/80 border border-slate-200/80">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    Sell Price & Gain %
                  </span>
                  {sellPrice != null ? (
                    <div>
                      <div className="text-base font-bold text-slate-900 font-mono flex items-center gap-1.5">
                        <span>{formatINR(sellPrice, { showDecimals: true })}</span>
                        {sellGainPercent != null && (
                          <span
                            className={`text-xs font-semibold px-1.5 py-0.2 rounded ${
                              sellGainPercent >= 0
                                ? 'text-emerald-700 bg-emerald-50'
                                : 'text-rose-700 bg-rose-50'
                            }`}
                          >
                            {sellGainPercent >= 0 ? '+' : ''}
                            {sellGainPercent.toFixed(2)}%
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        vs Offer Price ({formatINR(sharePrice)})
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-sm font-medium text-slate-400">Not sold yet</div>
                      <div className="text-xs text-slate-400">No sell price recorded</div>
                    </div>
                  )}
                </div>

                {/* 14. Realized Profit / Loss */}
                <div className="space-y-1 p-3 rounded-lg bg-slate-50/80 border border-slate-200/80">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    Realized Profit / Loss
                  </span>
                  {isSold ? (
                    <div>
                      <div
                        className={`text-base font-bold font-mono ${
                          realizedProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {realizedProfit >= 0 ? '+' : ''}
                        {formatINR(realizedProfit, { showDecimals: true })}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Gross realized capital gain
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-sm font-medium text-slate-400">₹0.00</div>
                      <div className="text-xs text-slate-400">Unrealized / awaiting sale</div>
                    </div>
                  )}
                </div>

                {/* 15. Realized Received Amount */}
                <div className="space-y-1 p-3 rounded-lg bg-slate-50/80 border border-slate-200/80">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    Realized Received Amount
                  </span>
                  {isSold ? (
                    <div>
                      <div className="text-base font-bold text-slate-900 font-mono">
                        {formatINR(realizedReceivedAmount, { showDecimals: true })}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Invested ({formatINR(investedAmount)}) + Profit ({formatINR(realizedProfit)})
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-sm font-medium text-slate-400">
                        {investedAmount > 0 ? formatINR(investedAmount) : '—'}
                      </div>
                      <div className="text-xs text-slate-400">
                        {investedAmount > 0 ? 'Invested capital held' : 'Awaiting allotment'}
                      </div>
                    </div>
                  )}
                </div>

                {/* 16. Commission in Rupees */}
                <div className="space-y-1 p-3 rounded-lg bg-slate-50/80 border border-slate-200/80">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    Commission in Rupees
                  </span>
                  {isSold ? (
                    <div>
                      <div className="text-base font-bold text-amber-700 font-mono">
                        {formatINR(commissionRupees, { showDecimals: true })}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {app.commissionRate || 0}% of Realized Profit
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-sm font-medium text-slate-400">₹0.00</div>
                      <div className="text-xs text-slate-400">Calculated on gross profit</div>
                    </div>
                  )}
                </div>

                {/* 17. Net Profit */}
                <div className="space-y-1 p-3 rounded-lg bg-emerald-50/70 border border-emerald-200">
                  <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wide">
                    Net Profit
                  </span>
                  {isSold ? (
                    <div>
                      <div
                        className={`text-base font-extrabold font-mono ${
                          netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {netProfit >= 0 ? '+' : ''}
                        {formatINR(netProfit, { showDecimals: true })}
                      </div>
                      <div className="text-xs text-emerald-800/80 mt-0.5">
                        Realized Profit − Commission ({formatINR(commissionRupees)})
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-sm font-medium text-slate-400">₹0.00</div>
                      <div className="text-xs text-slate-400">Post-commission net gain</div>
                    </div>
                  )}
                </div>

                {/* 18. Net Receivable Amount */}
                <div className="space-y-1 p-3 rounded-lg bg-[#e8f5ee] border-2 border-emerald-300 shadow-xs">
                  <span className="text-[11px] font-bold text-[#0e4b3e] uppercase tracking-wide flex items-center gap-1">
                    <Banknote className="w-3.5 h-3.5" />
                    Net Receivable Amount
                  </span>
                  {isSold ? (
                    <div>
                      <div className="text-lg font-extrabold text-[#0e4b3e] font-mono">
                        {formatINR(netReceivableAmount, { showDecimals: true })}
                      </div>
                      <div className="text-xs text-emerald-800 font-medium mt-0.5">
                        Received Amount − Commission ({formatINR(commissionRupees)})
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-sm font-medium text-slate-400">
                        {investedAmount > 0 ? formatINR(investedAmount) : '—'}
                      </div>
                      <div className="text-xs text-slate-400">
                        Final settlement payable upon sale
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Settlement Formula Audit Note */}
              <div className="p-3 bg-slate-50 border border-slate-200/90 rounded-lg text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <span>
                    <strong className="text-slate-800">Settlement Formula:</strong> Realized Received Amount ({formatINR(realizedReceivedAmount)}) − Commission ({formatINR(commissionRupees)}) = Net Receivable ({formatINR(netReceivableAmount)})
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                  Net Profit: {formatINR(netProfit)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================= MODAL FOOTER ================= */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-500">
            Application Reference:{' '}
            <span className="font-mono font-medium text-slate-700">
              {app.referenceNumber}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default ApplicationDetailModal;
