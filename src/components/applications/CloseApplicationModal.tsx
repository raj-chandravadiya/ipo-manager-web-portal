import React, { useState, useEffect } from 'react';
import {
  X,
  Archive,
  AlertTriangle,
  CheckCircle2,
  Receipt,
  Banknote,
} from 'lucide-react';
import type { Application } from '@/types';
import { formatINR } from '@/utils/formatters';
import { useData } from '@/context/DataContext';

interface CloseApplicationModalProps {
  application: Application | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const CloseApplicationModal: React.FC<CloseApplicationModalProps> = ({
  application,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { closeApplication } = useData();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Reset error and loading state on modal open
  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setLoading(false);
    }
  }, [isOpen]);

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

  // Financial metrics
  const sharePrice =
    app.ipo?.maxPrice != null && app.ipo.maxPrice > 0
      ? app.ipo.maxPrice
      : app.appliedAmount && app.sharesApplied
      ? app.appliedAmount / app.sharesApplied
      : 0;

  const sharesAllotted = app.sharesAllotted || app.sharesApplied || 0;
  const sellPrice = app.salePrice || 0;
  const investedAmount = app.allottedAmount || (sharesAllotted * sharePrice);

  const grossRevenue =
    app.grossRevenue != null
      ? app.grossRevenue
      : sellPrice > 0
      ? Number((sharesAllotted * sellPrice).toFixed(2))
      : 0;

  const grossProfit =
    app.grossProfit != null
      ? app.grossProfit
      : Number((grossRevenue - investedAmount).toFixed(2));

  const commissionRate = app.commissionRate || 0;
  const commissionAmount =
    app.commissionAmount != null
      ? app.commissionAmount
      : grossProfit > 0 && commissionRate > 0
      ? Number(((grossProfit * commissionRate) / 100).toFixed(2))
      : 0;

  const netReceivable =
    app.grossRevenue != null
      ? Number((app.grossRevenue - (app.commissionAmount || 0)).toFixed(2))
      : Number((grossRevenue - commissionAmount).toFixed(2));

  const netProfit =
    app.netProfit != null
      ? app.netProfit
      : Number((grossProfit - commissionAmount).toFixed(2));

  const handleConfirmClose = async () => {
    setLoading(true);
    setErrorMessage(null);

    const result = await closeApplication(app.id);

    setLoading(false);

    if (result.success) {
      onSuccess?.();
      onClose();
    } else {
      setErrorMessage(result.error || 'Failed to close application. Please try again.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={() => !loading && onClose()}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200/90 shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================= MODAL HEADER ================= */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-purple-50/60 to-white">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-purple-700 text-white flex items-center justify-center shadow-xs flex-shrink-0">
              <Archive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Close Application
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {app.ipo?.companyName} · {app.dematAccount?.holderName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ================= MODAL BODY ================= */}
        <div className="p-6 space-y-5">
          {/* Instructions Notice Card */}
          <div className="p-4 bg-amber-50/90 border border-amber-200/80 rounded-xl flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 leading-relaxed">
              <span className="font-semibold block mb-0.5">Payment Verification Checklist</span>
              Close this application once all payments are received in your bank account with commission deduction.
            </div>
          </div>

          {/* Error Message Alert */}
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
              {errorMessage}
            </div>
          )}

          {/* Prominent Net Receivable Display */}
          <div className="p-5 bg-gradient-to-br from-emerald-50 via-teal-50/50 to-white border border-emerald-200/90 rounded-2xl text-center space-y-1.5 shadow-2xs">
            <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
              Total Net Receivable Value
            </span>
            <div className="text-3xl font-extrabold text-[#0e4b3e] font-mono tracking-tight">
              {formatINR(netReceivable, { showDecimals: true })}
            </div>
            <p className="text-[11px] text-slate-500 font-medium">
              Invested Capital ({formatINR(investedAmount)}) + Net Profit ({formatINR(netProfit, { showDecimals: true })})
            </p>
          </div>

          {/* Settlement Context Summary */}
          <div className="p-3.5 bg-slate-50/90 rounded-xl border border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
            <div>
              <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
                Shares Sold
              </span>
              <span className="font-bold text-slate-900 font-mono mt-0.5 block">
                {sharesAllotted}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
                Sell Price
              </span>
              <span className="font-bold text-slate-900 font-mono mt-0.5 block">
                {sellPrice > 0 ? formatINR(sellPrice) : '—'}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
                Gross Revenue
              </span>
              <span className="font-bold text-slate-900 font-mono mt-0.5 block">
                {formatINR(grossRevenue, { showDecimals: true })}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-amber-700 font-semibold uppercase tracking-wider block">
                Commission ({commissionRate}%)
              </span>
              <span className="font-bold text-amber-700 font-mono mt-0.5 block">
                -{formatINR(commissionAmount, { showDecimals: true })}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-500 text-center">
            Once confirmed, this application will be updated to <strong className="text-purple-700 font-semibold">Closed</strong> status and archived in the database.
          </p>

          {/* ================= ACTIONS ================= */}
          <div className="flex items-center justify-end gap-3 pt-5 pb-1 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmClose}
              disabled={loading}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold bg-purple-700 hover:bg-purple-800 text-white shadow-sm transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Closing...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm &amp; Close</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CloseApplicationModal;
