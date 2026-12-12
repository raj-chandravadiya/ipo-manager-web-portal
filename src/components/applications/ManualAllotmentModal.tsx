import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, AlertCircle, Banknote } from 'lucide-react';
import { applicationApi, type ApiError } from '@/services/api';
import type { Application } from '@/types';
import { formatINR } from '@/utils/formatters';
import { usePrivacy } from '@/context/PrivacyContext';

interface ManualAllotmentModalProps {
  application: Application | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (updatedApp?: Application) => void;
}

export const ManualAllotmentModal: React.FC<ManualAllotmentModalProps> = ({
  application,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { formatPan } = usePrivacy();
  const [sharesInput, setSharesInput] = useState<string>('0');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && application) {
      const initialShares =
        application.sharesAllotted != null && application.sharesAllotted > 0
          ? String(application.sharesAllotted)
          : String(application.sharesApplied || 0);
      setSharesInput(initialShares);
      setErrorMessage(null);
      setLoading(false);
    }
  }, [isOpen, application]);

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
  const maxShares = Math.max(0, app.sharesApplied || 0);
  const lotSize = app.ipo?.lotSize || 0;
  const sharePrice =
    app.ipo?.maxPrice != null && app.ipo.maxPrice > 0
      ? Number(app.ipo.maxPrice)
      : app.sharesApplied > 0
      ? Number(app.appliedAmount || 0) / app.sharesApplied
      : 0;

  const parsedShares =
    sharesInput.trim() === '' ? NaN : Number.parseInt(sharesInput.trim(), 10);
  const isValidShares =
    Number.isInteger(parsedShares) &&
    parsedShares >= 0 &&
    parsedShares <= maxShares &&
    String(parsedShares) === sharesInput.trim();

  const previewAllottedAmount = isValidShares ? parsedShares * sharePrice : 0;
  const previewRefundAmount = isValidShares
    ? Math.max(0, (app.appliedAmount || maxShares * sharePrice) - previewAllottedAmount)
    : 0;

  const isIpoListed = app.ipo?.status?.code === 'LISTED';
  const resultingStatusLabel = !isValidShares
    ? '—'
    : isIpoListed
    ? parsedShares > 0
      ? 'Listed'
      : 'Closed'
    : 'Alloted / Not Alloted';

  const displayPan = formatPan(app.panNumber || app.dematAccount?.panNumber, 'Not stored');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidShares) {
      setErrorMessage(`Please enter a whole number between 0 and ${maxShares} shares.`);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const res = await applicationApi.recordAllotment(app.id, {
        statusCode: parsedShares > 0 ? 'ALLOTTED' : 'NOT_ALLOTTED',
        sharesAllotted: parsedShares,
      });

      if (res?.success) {
        onSuccess?.(res.data);
        onClose();
      } else {
        setErrorMessage(res?.message || 'Failed to save allotment shares.');
      }
    } catch (err) {
      const apiError = err as ApiError;
      setErrorMessage(apiError?.message || 'Failed to save allotment shares. Please try again.');
    } finally {
      setLoading(false);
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
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-50 to-white flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#0e4b3e] text-white flex items-center justify-center shadow-xs flex-shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                Add Manual Allotment
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {app.ipo?.companyName} · {app.dematAccount?.holderName} ({displayPan})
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

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1">
          <div className="p-3 sm:p-4 bg-slate-50 rounded-xl border border-slate-200/80 grid grid-cols-3 gap-2 sm:gap-3 text-center">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Applied Shares
              </span>
              <span className="text-sm font-bold text-slate-900 font-mono mt-0.5 block">
                {maxShares} shares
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
                Applied Amount
              </span>
              <span className="text-sm font-bold text-[#0e4b3e] font-mono mt-0.5 block">
                {formatINR(app.appliedAmount)}
              </span>
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="manualSharesAllotted" className="block text-xs font-semibold text-slate-700">
              Allotted Shares <span className="text-rose-500">*</span>
            </label>
            <input
              id="manualSharesAllotted"
              type="number"
              min={0}
              max={maxShares}
              step={1}
              required
              disabled={loading}
              value={sharesInput}
              onChange={(e) => setSharesInput(e.target.value)}
              placeholder={`Enter 0 to ${maxShares}`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#0e4b3e] focus:border-transparent transition-all"
              autoFocus
            />

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={() => setSharesInput('0')}
                className="px-2.5 py-1 text-[11px] font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                0 Shares (Not Allotted)
              </button>
              {lotSize > 0 && lotSize < maxShares && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setSharesInput(String(lotSize))}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  1 Lot ({lotSize} shares)
                </button>
              )}
              {maxShares > 0 && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setSharesInput(String(maxShares))}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  Full ({maxShares} shares)
                </button>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <Banknote className="w-4 h-4 text-[#0e4b3e]" />
              <span>Summary Preview</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Allotted Amount</span>
              <span className="font-mono font-semibold text-slate-900">
                {formatINR(previewAllottedAmount)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Refund / Unblocked Amount</span>
              <span className="font-mono font-semibold text-slate-900">
                {formatINR(previewRefundAmount)}
              </span>
            </div>
            <div className="flex justify-between items-center pt-1.5 border-t border-slate-200/80">
              <span className="text-slate-600">Resulting Application Status</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                {resultingStatusLabel}
              </span>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-xs font-semibold border border-slate-200 sm:border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !isValidShares}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-semibold text-white bg-[#0e4b3e] hover:bg-[#0a382e] rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : 'Save Allotment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
