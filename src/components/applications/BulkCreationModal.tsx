import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Layers,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Hash,
  CreditCard,
  Building2,
  Wallet,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import type { ApplicationCategoryCode } from '@/types';
import { formatINR } from '@/utils/formatters';

interface BulkCreationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type IdentifierMode = 'PAN' | 'APPLICATION_NUMBER';

export const BulkCreationModal: React.FC<BulkCreationModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { ipos, dematAccounts, fundingSources, createBulkApplications } = useData();

  // Step state: 1 or 2
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1: Base Configuration
  const [selectedIpoId, setSelectedIpoId] = useState<number>(ipos[0]?.id || 1);
  const [selectedFundingId, setSelectedFundingId] = useState<number>(fundingSources[0]?.id || 1);
  const [category, setCategory] = useState<ApplicationCategoryCode>('RETAIL');
  const [lots, setLots] = useState<number>(1);
  const [commissionRate, setCommissionRate] = useState<number>(0);

  // Step 2: Application Count & Identifier Selection
  const [numApplications, setNumApplications] = useState<number>(3);
  const [identifierMode, setIdentifierMode] = useState<IdentifierMode>('PAN');
  const [identifierValues, setIdentifierValues] = useState<string[]>(['', '', '']);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      if (ipos.length > 0) setSelectedIpoId(ipos[0].id);
      if (fundingSources.length > 0) setSelectedFundingId(fundingSources[0].id);
      setCategory('RETAIL');
      setLots(1);
      setCommissionRate(0);
      setNumApplications(3);
      setIdentifierMode('PAN');
      setIdentifierValues(['', '', '']);
      setErrorMessage(null);
      setLoading(false);
    }
  }, [isOpen, ipos, fundingSources]);

  // Sync identifier inputs array when numApplications changes
  const handleCountChange = (count: number) => {
    const validCount = Math.max(1, Math.min(50, count));
    setNumApplications(validCount);
    setIdentifierValues((prev) => {
      const next = [...prev];
      if (validCount > next.length) {
        while (next.length < validCount) next.push('');
      } else if (validCount < next.length) {
        return next.slice(0, validCount);
      }
      return next;
    });
  };

  const handleIdentifierValueChange = (index: number, val: string) => {
    setIdentifierValues((prev) => {
      const next = [...prev];
      next[index] = val;
      return next;
    });
  };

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
  const lotSize = activeIpo?.lotSize || 100;
  const maxPrice = activeIpo?.maxPrice || 150;
  const singleAppBid = lots * lotSize * maxPrice;
  const totalBatchBid = singleAppBid * numApplications;

  // Validation before proceeding to step 2
  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIpoId) {
      setErrorMessage('Please select an IPO.');
      return;
    }
    if (!selectedFundingId) {
      setErrorMessage('Please select a funding source.');
      return;
    }
    if (lots < 1) {
      setErrorMessage('Lots must be at least 1.');
      return;
    }

    setErrorMessage(null);
    setStep(2);
  };

  // Submission handler in step 2
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validate that inputs have some values
    const filledValues = identifierValues.map((v) => v.trim());
    const hasEmpty = filledValues.some((v) => !v);
    if (hasEmpty) {
      setErrorMessage(
        `Please fill all ${numApplications} ${
          identifierMode === 'PAN' ? 'PAN numbers' : 'application numbers'
        }.`
      );
      return;
    }

    // Check for duplicates within the batch
    const uniqueSet = new Set(filledValues.map((v) => v.toUpperCase()));
    if (uniqueSet.size !== filledValues.length) {
      setErrorMessage('Duplicate values found within the batch. Each application must have a unique identifier.');
      return;
    }

    setLoading(true);

    // Map each identifier to Demat accounts or generate batch items
    const applicationsPayload = filledValues.map((val, idx) => {
      // Find demat account by PAN if PAN mode, or fallback to index matching
      let matchingDemat = null;
      if (identifierMode === 'PAN') {
        matchingDemat = dematAccounts.find(
          (d) => d.panNumber?.toUpperCase() === val.toUpperCase()
        );
      }
      if (!matchingDemat) {
        matchingDemat = dematAccounts[idx % dematAccounts.length] || dematAccounts[0];
      }

      return {
        dematAccountId: matchingDemat?.id || 1,
        lotsApplied: lots,
        categoryCode: category,
        commissionRate: commissionRate || 0,
        identifierType: identifierMode === 'PAN' ? 'PAN Number' : 'Application Number',
        identifierValue: val.toUpperCase(),
      };
    });

    const isThirdParty = commissionRate > 0;

    const result = await createBulkApplications({
      ipoId: selectedIpoId,
      fundingSourceId: selectedFundingId,
      applicationTypeCode: isThirdParty ? 'THIRD_PARTY' : 'NORMAL',
      defaultCategoryCode: category,
      defaultLotsApplied: lots,
      defaultCommissionRate: commissionRate || 0,
      applications: applicationsPayload,
    });

    setLoading(false);

    if (result.success) {
      onSuccess?.();
      onClose();
    } else {
      setErrorMessage(result.error || 'Failed to submit bulk applications. Please try again.');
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
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-blue-50/50 via-slate-50 to-white flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs flex-shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  Bulk Creation
                </h2>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  Step {step} of 2
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {step === 1 ? 'Configure IPO & Common Parameters' : 'Set Application Count & Enter Identifiers'}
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

        {/* ================= STEP INDICATOR BAR ================= */}
        <div className="px-4 sm:px-6 pt-3 pb-2 bg-slate-50/60 border-b border-slate-100 flex items-center justify-between text-xs flex-shrink-0">
          <div className={`flex items-center gap-2 font-medium ${step === 1 ? 'text-blue-700 font-bold' : 'text-slate-600'}`}>
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step === 1 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'}`}>
              1
            </span>
            <span>IPO &amp; Quota Setup</span>
          </div>
          <div className="w-6 sm:w-8 h-px bg-slate-200" />
          <div className={`flex items-center gap-2 font-medium ${step === 2 ? 'text-blue-700 font-bold' : 'text-slate-400'}`}>
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step === 2 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
              2
            </span>
            <span>Batch Identifiers</span>
          </div>
        </div>

        {/* ================= STEP 1 FORM ================= */}
        {step === 1 && (
          <form onSubmit={handleNextStep} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {errorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* IPO Selection */}
            <div className="space-y-1.5">
              <label htmlFor="bulkIpoSelect" className="block text-xs font-semibold text-slate-700">
                IPO Selection <span className="text-rose-500">*</span>
              </label>
              <select
                id="bulkIpoSelect"
                value={selectedIpoId}
                onChange={(e) => setSelectedIpoId(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium text-slate-900 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
              >
                {ipos.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.companyName} ({i.symbol}) — {formatINR(i.maxPrice || 0)} / share (Lot: {i.lotSize || 100})
                  </option>
                ))}
              </select>
            </div>

            {/* Funding Source Selection */}
            <div className="space-y-1.5">
              <label htmlFor="bulkFundingSelect" className="block text-xs font-semibold text-slate-700">
                Shared Funding Source <span className="text-rose-500">*</span>
              </label>
              <select
                id="bulkFundingSelect"
                value={selectedFundingId}
                onChange={(e) => setSelectedFundingId(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-medium text-slate-900 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
              >
                {fundingSources.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.displayLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* Category Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Default Category <span className="text-rose-500">*</span>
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
                        ? 'bg-blue-50 border-blue-500 text-blue-800 shadow-2xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-xs font-bold">{c.label}</div>
                    <div className="text-[10px] text-slate-500 font-medium">{c.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Lots & Commission */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="bulkLotsInput" className="block text-xs font-semibold text-slate-700">
                  Lots Applied per Application <span className="text-rose-500">*</span>
                </label>
                <input
                  id="bulkLotsInput"
                  type="number"
                  min="1"
                  max="100"
                  step="1"
                  required
                  value={lots}
                  onChange={(e) => setLots(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
                />
                <span className="text-[11px] text-slate-500 block">
                  {lots * lotSize} shares @ {formatINR(maxPrice)} ({formatINR(singleAppBid)} / bid)
                </span>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="bulkCommissionInput" className="block text-xs font-semibold text-slate-700">
                  Default Commission (%)
                </label>
                <div className="relative rounded-xl shadow-2xs">
                  <input
                    id="bulkCommissionInput"
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={commissionRate}
                    onChange={(e) => setCommissionRate(Math.max(0, parseFloat(e.target.value) || 0))}
                    placeholder="0"
                    className="w-full pl-3.5 pr-8 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
                  />
                  <span className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-400 font-semibold text-xs">
                    %
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 block">
                  Profit sharing rate on profit
                </span>
              </div>
            </div>

            {/* Action Buttons Step 1 */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 flex-shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all cursor-pointer flex items-center gap-2"
              >
                <span>Next: Add Identifiers</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* ================= STEP 2 FORM ================= */}
        {step === 2 && (
          <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
            {errorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Number of Applications & Radio Mode */}
            <div className="p-4 bg-slate-50/90 rounded-xl border border-slate-200/80 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="space-y-1.5">
                  <label htmlFor="numAppsInput" className="block text-xs font-semibold text-slate-700">
                    Enter number of Application <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="numAppsInput"
                    type="number"
                    min="1"
                    max="50"
                    required
                    disabled={loading}
                    value={numApplications}
                    onChange={(e) => handleCountChange(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
                  />
                </div>

                {/* Radio selection between PAN Number or Application Number */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-slate-700">
                    Identifier Type <span className="text-rose-500">*</span>
                  </span>
                  <div className="flex items-center gap-3 pt-1">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="radio"
                        name="identifierMode"
                        value="PAN"
                        checked={identifierMode === 'PAN'}
                        onChange={() => setIdentifierMode('PAN')}
                        disabled={loading}
                        className="w-4 h-4 text-blue-600 focus:ring-blue-500 border-slate-300"
                      />
                      <span>PAN Number</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="radio"
                        name="identifierMode"
                        value="APPLICATION_NUMBER"
                        checked={identifierMode === 'APPLICATION_NUMBER'}
                        onChange={() => setIdentifierMode('APPLICATION_NUMBER')}
                        disabled={loading}
                        className="w-4 h-4 text-blue-600 focus:ring-blue-500 border-slate-300"
                      />
                      <span>Application Number</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Total Estimated Capital Banner */}
              <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs text-slate-600">
                <span>
                  <strong>{numApplications}</strong> applications × {lots} lots ({lots * lotSize} shares)
                </span>
                <span className="font-bold text-slate-900 font-mono text-sm">
                  Total Bid: {formatINR(totalBatchBid)}
                </span>
              </div>
            </div>

            {/* Dynamic Input Boxes for selected radio */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  {identifierMode === 'PAN' ? 'Enter PAN Numbers' : 'Enter Application Numbers'} ({numApplications} inputs)
                </span>
                <span className="text-[11px] text-slate-500">
                  {identifierMode === 'PAN' ? '10-character PAN' : 'Reference/Slip ID'}
                </span>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1 rounded-xl">
                {Array.from({ length: numApplications }).map((_, idx) => (
                  <div key={idx} className="flex items-center gap-2.5">
                    <span className="w-7 text-xs font-bold text-slate-400 font-mono text-right flex-shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="relative flex-1 rounded-xl shadow-2xs">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        {identifierMode === 'PAN' ? (
                          <CreditCard className="w-4 h-4" />
                        ) : (
                          <Hash className="w-4 h-4" />
                        )}
                      </span>
                      <input
                        type="text"
                        required
                        disabled={loading}
                        value={identifierValues[idx] || ''}
                        onChange={(e) => handleIdentifierValueChange(idx, e.target.value)}
                        placeholder={
                          identifierMode === 'PAN'
                            ? `e.g. ABCDE${1000 + idx}F`
                            : `e.g. APP-${1000 + idx}`
                        }
                        className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-mono uppercase text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ================= ACTIONS ================= */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-4 border-t border-slate-100 flex-shrink-0">
              <button
                type="button"
                onClick={() => setStep(1)}
                disabled={loading}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Creating Batch...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Submit Batch ({numApplications})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default BulkCreationModal;
