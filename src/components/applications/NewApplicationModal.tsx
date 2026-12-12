import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Plus,
  AlertCircle,
  Building2,
  Wallet,
  UserCheck,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { usePrivacy } from '@/context/PrivacyContext';
import type { ApplicationCategoryCode } from '@/types';
import { formatINR } from '@/utils/formatters';

interface NewApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const NewApplicationModal: React.FC<NewApplicationModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { ipos, dematAccounts, fundingSources, applications, createApplication } = useData();
  const { formatPan } = usePrivacy();

  // Available IPOs
  const availableIpos = useMemo(() => {
    return ipos.length > 0 ? ipos : [];
  }, [ipos]);

  // Form States
  const [selectedIpoId, setSelectedIpoId] = useState<number>(availableIpos[0]?.id || 1);
  const [selectedDematId, setSelectedDematId] = useState<number>(dematAccounts[0]?.id || 1);
  const [selectedFundingId, setSelectedFundingId] = useState<number>(fundingSources[0]?.id || 1);
  const [category, setCategory] = useState<ApplicationCategoryCode>('RETAIL');
  const [lots, setLots] = useState<number>(1);
  const [commissionRate, setCommissionRate] = useState<number>(0);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Initialize/reset states when modal opens
  useEffect(() => {
    if (isOpen) {
      if (availableIpos.length > 0) {
        setSelectedIpoId(availableIpos[0].id);
      }
      if (dematAccounts.length > 0) {
        setSelectedDematId(dematAccounts[0].id);
      }
      if (fundingSources.length > 0) {
        setSelectedFundingId(fundingSources[0].id);
      }
      setCategory('RETAIL');
      setLots(1);
      setCommissionRate(0);
      setErrorMessage(null);
      setLoading(false);
    }
  }, [isOpen, availableIpos, dematAccounts, fundingSources]);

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

  if (!isOpen) return null;

  const activeIpo = ipos.find((i) => i.id === selectedIpoId) || ipos[0];
  const activeDemat = dematAccounts.find((d) => d.id === selectedDematId) || dematAccounts[0];
  const activeFunding = fundingSources.find((f) => f.id === selectedFundingId) || fundingSources[0];

  const lotSize = activeIpo?.lotSize || 100;
  const maxPrice = activeIpo?.maxPrice || 150;
  const totalShares = Math.max(1, lots) * lotSize;
  const totalBidAmount = totalShares * maxPrice;

  // Validation
  const isDuplicateBid = applications.some(
    (a) => a.ipoId === selectedIpoId && a.dematAccountId === selectedDematId
  );

  const isRetailViolation = category === 'RETAIL' && totalBidAmount > 200000;
  const isShniViolation = category === 'SHNI' && (totalBidAmount <= 200000 || totalBidAmount > 1000000);
  const isBhniViolation = category === 'BHNI' && totalBidAmount <= 1000000;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedIpoId) {
      setErrorMessage('Please select an IPO.');
      return;
    }
    if (!selectedDematId) {
      setErrorMessage('Please select a Demat account.');
      return;
    }
    if (!selectedFundingId) {
      setErrorMessage('Please select a funding source.');
      return;
    }
    if (lots < 1) {
      setErrorMessage('Number of lots must be at least 1.');
      return;
    }
    if (isDuplicateBid) {
      setErrorMessage(`Demat holder ${activeDemat?.holderName || ''} already has an application for this IPO.`);
      return;
    }
    if (isRetailViolation) {
      setErrorMessage('Retail applications cannot exceed ₹2,00,000. Please reduce lots or choose sHNI/bHNI.');
      return;
    }
    if (isShniViolation) {
      setErrorMessage('sHNI category requires bid amount between ₹2,00,001 and ₹10,00,000.');
      return;
    }
    if (isBhniViolation) {
      setErrorMessage('bHNI category requires bid amount greater than ₹10,00,000.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    const isThirdParty = commissionRate > 0 || (activeDemat?.holderType?.code === 'THIRD_PARTY');

    const result = await createApplication({
      ipoId: selectedIpoId,
      dematAccountId: selectedDematId,
      fundingSourceId: selectedFundingId,
      applicationTypeCode: isThirdParty ? 'THIRD_PARTY' : 'NORMAL',
      categoryCode: category,
      lotsApplied: lots,
      commissionRate: commissionRate || 0,
    });

    setLoading(false);

    if (result.success) {
      onSuccess?.();
      onClose();
    } else {
      setErrorMessage(result.error || 'Failed to submit application. Please try again.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={() => !loading && onClose()}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200/90 shadow-2xl w-full max-w-xl max-h-[92dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================= MODAL HEADER ================= */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-emerald-50/50 via-slate-50 to-white flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#0e4b3e] text-white flex items-center justify-center shadow-xs flex-shrink-0">
              <Plus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                New Application
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                Apply for an open IPO and configure bidding details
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

        {/* ================= FORM BODY ================= */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {/* Error Message Alert */}
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-800 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 1. IPO Selection */}
          <div className="space-y-1.5">
            <label htmlFor="modalIpoSelect" className="block text-xs font-semibold text-slate-700">
              IPO Selection <span className="text-rose-500">*</span>
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <select
                id="modalIpoSelect"
                value={selectedIpoId}
                onChange={(e) => setSelectedIpoId(Number(e.target.value))}
                disabled={loading}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium text-slate-900 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0e4b3e] focus:border-transparent transition-all"
              >
                {availableIpos.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.companyName} ({i.symbol}) — {formatINR(i.maxPrice || 0)} / share (Lot: {i.lotSize || 100})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 2. Demat Account & 3. Funding Source */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Demat Account */}
            <div className="space-y-1.5">
              <label htmlFor="modalDematSelect" className="block text-xs font-semibold text-slate-700">
                Demat Account <span className="text-rose-500">*</span>
              </label>
              <select
                id="modalDematSelect"
                value={selectedDematId}
                onChange={(e) => setSelectedDematId(Number(e.target.value))}
                disabled={loading}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium text-slate-900 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0e4b3e] focus:border-transparent transition-all"
              >
                {dematAccounts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.holderName} {d.panNumber ? `(${formatPan(d.panNumber)})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Funding Source */}
            <div className="space-y-1.5">
              <label htmlFor="modalFundingSelect" className="block text-xs font-semibold text-slate-700">
                Funding Source <span className="text-rose-500">*</span>
              </label>
              <select
                id="modalFundingSelect"
                value={selectedFundingId}
                onChange={(e) => setSelectedFundingId(Number(e.target.value))}
                disabled={loading}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium text-slate-900 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0e4b3e] focus:border-transparent transition-all"
              >
                {fundingSources.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.displayLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4. Category */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Category <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { code: 'RETAIL' as const, label: 'Retail', desc: '≤ ₹2 Lakh' },
                { code: 'SHNI' as const, label: 'sHNI', desc: '₹2L – ₹10L' },
                { code: 'BHNI' as const, label: 'bHNI', desc: '> ₹10 Lakh' },
                { code: 'SHAREHOLDER' as const, label: 'Shareholder', desc: 'Quota' },
              ].map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setCategory(c.code)}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                    category === c.code
                      ? 'bg-[#e8f5ee] border-emerald-500 text-[#0e4b3e] shadow-2xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-xs font-bold">{c.label}</div>
                  <div className="text-[10px] text-slate-500 font-medium">{c.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 5. Lots & 6. Commission */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Lots */}
            <div className="space-y-1.5">
              <label htmlFor="modalLotsInput" className="block text-xs font-semibold text-slate-700">
                Lots <span className="text-rose-500">*</span>
              </label>
              <div className="relative rounded-xl shadow-2xs">
                <input
                  id="modalLotsInput"
                  type="number"
                  min="1"
                  max="100"
                  step="1"
                  required
                  disabled={loading}
                  value={lots}
                  onChange={(e) => setLots(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#0e4b3e] focus:border-transparent transition-all"
                />
              </div>
              <span className="text-[11px] text-slate-500 block">
                {totalShares} shares ({lots} × {lotSize} lot size)
              </span>
            </div>

            {/* Commission */}
            <div className="space-y-1.5">
              <label htmlFor="modalCommissionInput" className="block text-xs font-semibold text-slate-700">
                Commission (%)
              </label>
              <div className="relative rounded-xl shadow-2xs">
                <input
                  id="modalCommissionInput"
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  disabled={loading}
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(Math.max(0, parseFloat(e.target.value) || 0))}
                  placeholder="0"
                  className="w-full pl-3.5 pr-8 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#0e4b3e] focus:border-transparent transition-all"
                />
                <span className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-400 font-semibold text-xs">
                  %
                </span>
              </div>
              <span className="text-[11px] text-slate-500 block">
                Profit sharing rate on profit (optional)
              </span>
            </div>
          </div>

          {/* Computed Bid Summary Tile */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between text-xs">
            <div>
              <span className="text-slate-500 font-medium block">Total Bid Amount</span>
              <span className="font-bold text-slate-900 text-sm font-mono mt-0.5 block">
                {formatINR(totalBidAmount)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 font-medium block">Issue Price / Cut-off</span>
              <span className="font-semibold text-slate-700 font-mono mt-0.5 block">
                {formatINR(maxPrice)}
              </span>
            </div>
          </div>

          {/* ================= ACTIONS ================= */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 pt-4 border-t border-slate-100 flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-semibold bg-[#0e4b3e] hover:bg-[#09352c] text-white shadow-sm transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Submit Application</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NewApplicationModal;
