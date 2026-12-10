import React, { useState, useEffect } from 'react';
import {
  X,
  TrendingUp,
  Calendar,
  AlertCircle,
  Banknote,
  Receipt,
  CheckCircle2,
} from 'lucide-react';
import { ipoApi } from '@/services/api';
import { ENABLE_IPO_PREMIUM_DATA } from '@/config/features';
import type { Application } from '@/types';
import { formatINR, formatDate } from '@/utils/formatters';
import { useData } from '@/context/DataContext';

interface SettleApplicationModalProps {
  application: Application | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const SettleApplicationModal: React.FC<SettleApplicationModalProps> = ({
  application,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { settleApplication } = useData();

  // Today's date in YYYY-MM-DD
  const todayStr = new Date().toISOString().split('T')[0];

  const [sellPriceInput, setSellPriceInput] = useState<string>('');
  const [sellDateInput, setSellDateInput] = useState<string>(todayStr);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Initialize/reset form when modal opens
  useEffect(() => {
    if (isOpen && application) {
      // If application already has salePrice, prefill; otherwise suggest current price or listing price when market data is enabled
      const suggestedPrice =
        application.salePrice != null
          ? String(application.salePrice)
          : ENABLE_IPO_PREMIUM_DATA && application.ipo?.currentPrice != null
          ? String(application.ipo.currentPrice)
          : ENABLE_IPO_PREMIUM_DATA && application.ipo?.listingPrice != null
          ? String(application.ipo.listingPrice)
          : '';
      setSellPriceInput(suggestedPrice);
      setSellDateInput(application.saleDate || todayStr);
      setErrorMessage(null);
      setLoading(false);

      if (
        ENABLE_IPO_PREMIUM_DATA &&
        application.salePrice == null &&
        application.ipo?.id &&
        application.ipo.status?.code === 'LISTED'
      ) {
        let isActive = true;
        ipoApi
          .getIpoCurrentPrice(application.ipo.id)
          .then((res) => {
            if (!isActive || !res?.success || res.data?.currentPrice == null) return;
            setSellPriceInput((prev) =>
              prev === '' || prev === suggestedPrice ? String(res.data.currentPrice) : prev,
            );
          })
          .catch(() => {
            // ignore gracefully
          });
        return () => {
          isActive = false;
        };
      }
    }
  }, [isOpen, application, todayStr]);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, loading]);

  if (!isOpen || !application) return null;

  const app = application;

  const sharePrice =
    app.ipo?.maxPrice != null && app.ipo.maxPrice > 0
      ? app.ipo.maxPrice
      : app.appliedAmount && app.sharesApplied
      ? app.appliedAmount / app.sharesApplied
      : 0;

  const sharesAllotted = app.sharesAllotted || app.sharesApplied || 0;
  const investedAmount = app.allottedAmount || (sharesAllotted * sharePrice);

  const parsedSellPrice = parseFloat(sellPriceInput);
  const isValidPrice = !isNaN(parsedSellPrice) && parsedSellPrice > 0;

  // Real-time calculation preview
  let grossRevenue = 0;
  let grossProfit = 0;
  let commissionAmount = 0;
  let netProfit = 0;
  let netReceivable = 0;
  let gainPercent = 0;

  if (isValidPrice && sharesAllotted > 0) {
    grossRevenue = Number((sharesAllotted * parsedSellPrice).toFixed(2));
    grossProfit = Number((grossRevenue - investedAmount).toFixed(2));
    if (grossProfit > 0 && (app.commissionRate || 0) > 0) {
      commissionAmount = Number(((grossProfit * app.commissionRate) / 100).toFixed(2));
    }
    netProfit = Number((grossProfit - commissionAmount).toFixed(2));
    netReceivable = Number((grossRevenue - commissionAmount).toFixed(2));
    if (sharePrice > 0) {
      gainPercent = Number((((parsedSellPrice - sharePrice) / sharePrice) * 100).toFixed(2));
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPrice) {
      setErrorMessage('Please enter a valid positive sale price per share.');
      return;
    }
    if (!sellDateInput) {
      setErrorMessage('Please select a sale date.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    const result = await settleApplication(app.id, {
      salePrice: parsedSellPrice,
      saleDate: sellDateInput,
    });

    setLoading(false);

    if (result.success) {
      onSuccess?.();
      onClose();
    } else {
      setErrorMessage(result.error || 'Failed to settle application. Please try again.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={() => !loading && onClose()}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200/90 shadow-2xl w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================= HEADER ================= */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-50 to-white flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#0e4b3e] text-white flex items-center justify-center shadow-xs flex-shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                Settle Application
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {app.ipo?.companyName} · {app.dematAccount?.holderName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ================= BODY ================= */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1">
          {/* Context Overview Tile */}
          <div className="p-3 sm:p-4 bg-slate-50 rounded-xl border border-slate-200/80 grid grid-cols-3 gap-2 sm:gap-3 text-center">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Allotted Shares
              </span>
              <span className="text-sm font-bold text-slate-900 font-mono mt-0.5 block">
                {sharesAllotted} shares
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Offer Price
              </span>
              <span className="text-sm font-bold text-slate-900 font-mono mt-0.5 block">
                {formatINR(sharePrice)}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Invested Capital
              </span>
              <span className="text-sm font-bold text-[#0e4b3e] font-mono mt-0.5 block">
                {formatINR(investedAmount)}
              </span>
            </div>
          </div>

          {/* Error Message Alert */}
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Input: Sell Price */}
          <div className="space-y-1.5">
            <label
              htmlFor="sellPrice"
              className="block text-xs font-semibold text-slate-700"
            >
              Sell Price per Share (₹) <span className="text-rose-500">*</span>
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 font-mono text-sm font-semibold">
                ₹
              </span>
              <input
                id="sellPrice"
                type="number"
                step="any"
                min="0.01"
                required
                disabled={loading}
                value={sellPriceInput}
                onChange={(e) => setSellPriceInput(e.target.value)}
                placeholder="Enter exit price (e.g. 185 or 225.50)"
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#0e4b3e] focus:border-transparent transition-all"
                autoFocus
              />
            </div>
          </div>

          {/* Input: Sell Date */}
          <div className="space-y-1.5">
            <label
              htmlFor="sellDate"
              className="block text-xs font-semibold text-slate-700"
            >
              Sell Date <span className="text-rose-500">*</span>
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Calendar className="w-4 h-4" />
              </span>
              <input
                id="sellDate"
                type="date"
                required
                max={todayStr}
                disabled={loading}
                value={sellDateInput}
                onChange={(e) => setSellDateInput(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#0e4b3e] focus:border-transparent transition-all"
              />
            </div>
          </div>

          {/* Live Calculation Preview Card */}
          {isValidPrice && (
            <div className="p-4 bg-[#e8f5ee]/70 border border-emerald-200/90 rounded-xl space-y-3 animate-in fade-in duration-150">
              <div className="flex items-center justify-between border-b border-emerald-200/70 pb-2.5">
                <span className="text-xs font-semibold text-slate-700">
                  Exit Valuation ({gainPercent >= 0 ? '+' : ''}{gainPercent}% vs offer)
                </span>
                <span className="text-xs font-bold text-emerald-900 font-mono">
                  {formatINR(grossRevenue, { showDecimals: true })}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block">
                    Realized Gain
                  </span>
                  <span
                    className={`font-bold font-mono ${
                      grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {grossProfit >= 0 ? '+' : ''}
                    {formatINR(grossProfit, { showDecimals: true })}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block">
                    Commission ({app.commissionRate || 0}%)
                  </span>
                  <span className="font-bold text-amber-700 font-mono">
                    {formatINR(commissionAmount, { showDecimals: true })}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-emerald-800 uppercase tracking-wider block">
                    Net Profit
                  </span>
                  <span
                    className={`font-extrabold font-mono ${
                      netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {netProfit >= 0 ? '+' : ''}
                    {formatINR(netProfit, { showDecimals: true })}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[#0e4b3e] uppercase tracking-wider block font-semibold">
                    Net Receivable
                  </span>
                  <span className="font-extrabold text-[#0e4b3e] font-mono">
                    {formatINR(netReceivable, { showDecimals: true })}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ================= ACTIONS ================= */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 pt-4 sm:pt-5 pb-1 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !isValidPrice}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-semibold bg-[#0e4b3e] hover:bg-[#09352c] text-white shadow-sm transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Settling...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Submit &amp; Settle</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SettleApplicationModal;
