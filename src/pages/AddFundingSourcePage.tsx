import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { dematAccountApi, lookupApi, type LookupDetailItem } from '@/services/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Toast } from '@/components/ui/Toast';
import type { DematAccount } from '@/types';

// Fallback bank list if network/lookup API is temporarily unavailable
const FALLBACK_BANK_OPTIONS = [
  { value: 'HDFC', label: 'HDFC Bank' },
  { value: 'SBI', label: 'State Bank of India' },
  { value: 'ICICI', label: 'ICICI Bank' },
  { value: 'AXIS', label: 'Axis Bank' },
  { value: 'KOTAK', label: 'Kotak Mahindra Bank' },
  { value: 'PNB', label: 'Punjab National Bank' },
  { value: 'BOB', label: 'Bank of Baroda' },
  { value: 'OTHER', label: 'Other Bank' },
];

export const AddFundingSourcePage: React.FC = () => {
  const navigate = useNavigate();
  const { dematAccounts: contextDematAccounts, addFundingSource } = useData();

  // Investor Type: Existing Demat Investor vs External Investor
  const [investorType, setInvestorType] = useState<'EXISTING_INVESTOR' | 'OTHER_INVESTOR'>('EXISTING_INVESTOR');

  // Live state fetched directly from APIs on page entry
  const [ownedDematHolders, setOwnedDematHolders] = useState<DematAccount[]>([]);
  const [bankList, setBankList] = useState<LookupDetailItem[]>([]);
  const [isLoadingHolders, setIsLoadingHolders] = useState<boolean>(true);
  const [isLoadingBanks, setIsLoadingBanks] = useState<boolean>(true);

  // Form Fields - Default to empty so placeholders are displayed initially
  const [selectedDematId, setSelectedDematId] = useState<number | ''>('');
  const [customInvestorName, setCustomInvestorName] = useState('');
  const [customMobileNumber, setCustomMobileNumber] = useState('');
  const [bankCode, setBankCode] = useState<string>('');
  const [fundingMethod, setFundingMethod] = useState<'UPI' | 'NETBANKING'>('UPI');
  const [accountLastFour, setAccountLastFour] = useState('');
  const [upiId, setUpiId] = useState('');

  // Touched state for frontend inline validations
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Upper-right Pop-up Toast for Backend responses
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

  // 1. On page entry: hit APIs to get Owned Demat accounts and Supported Banks list
  useEffect(() => {
    let isMounted = true;

    // Fetch Demat accounts associated with the current logged-in user
    const fetchOwnedDematHolders = async () => {
      setIsLoadingHolders(true);
      try {
        const res = await dematAccountApi.getDematAccounts();
        if (isMounted && res && res.success && Array.isArray(res.data)) {
          // Include all Demat accounts associated with the logged-in user (including those without PAN)
          setOwnedDematHolders(res.data);
        } else if (isMounted) {
          setOwnedDematHolders(contextDematAccounts);
        }
      } catch (err) {
        console.warn('Could not fetch demat accounts from API, using fallback data:', err);
        if (isMounted) {
          setOwnedDematHolders(contextDematAccounts);
        }
      } finally {
        if (isMounted) setIsLoadingHolders(false);
      }
    };

    // Fetch Supported Banks list from Lookups API
    const fetchSupportedBanks = async () => {
      setIsLoadingBanks(true);
      try {
        const res = await lookupApi.getDetailsByCategory('BANK');
        if (isMounted && res && res.success && Array.isArray(res.data) && res.data.length > 0) {
          // Sort banks by sortOrder
          const sorted = [...res.data].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
          setBankList(sorted);
        } else if (isMounted) {
          setBankList(
            FALLBACK_BANK_OPTIONS.map((b, idx) => ({
              id: idx + 1,
              code: b.value,
              displayName: b.label,
              sortOrder: idx + 1,
            }))
          );
        }
      } catch (err) {
        console.warn('Could not fetch banks from Lookup API, using fallback options:', err);
        if (isMounted) {
          setBankList(
            FALLBACK_BANK_OPTIONS.map((b, idx) => ({
              id: idx + 1,
              code: b.value,
              displayName: b.label,
              sortOrder: idx + 1,
            }))
          );
        }
      } finally {
        if (isMounted) setIsLoadingBanks(false);
      }
    };

    fetchOwnedDematHolders();
    fetchSupportedBanks();

    return () => {
      isMounted = false;
    };
  }, [contextDematAccounts]);

  // Selected demat account info
  const selectedDemat = ownedDematHolders.find((d) => d.id === selectedDematId);
  const activeInvestorName =
    investorType === 'EXISTING_INVESTOR'
      ? selectedDemat?.holderName || ''
      : customInvestorName.trim();

  // Frontend Validations
  const isDematValid = investorType === 'EXISTING_INVESTOR' ? !!selectedDematId : true;
  const isNameValid = investorType === 'EXISTING_INVESTOR' ? true : customInvestorName.trim().length >= 2;
  const isMobileValid =
    investorType === 'EXISTING_INVESTOR' ? true : /^[6-9]\d{9}$/.test(customMobileNumber.trim());
  const isBankValid = bankCode.trim().length > 0;
  const isLastFourValid = /^\d{4}$/.test(accountLastFour.trim());
  const isUpiValid = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(upiId.trim());

  const canSubmit =
    !isSubmitting &&
    isDematValid &&
    isNameValid &&
    isMobileValid &&
    isBankValid &&
    (fundingMethod === 'NETBANKING' ? isLastFourValid : isUpiValid);

  // Extract first word of bank name for generated display label (replacing UPI/Netbanking)
  const selectedBank = bankList.find((b) => b.code === bankCode);
  const getBankFirstWord = (code: string, displayName?: string) => {
    if (!code && !displayName) return 'Bank';
    const upper = (code || '').toUpperCase();
    if (upper === 'SBI') return 'SBI';
    if (upper === 'BOB') return 'BOB';
    if (upper === 'PNB') return 'PNB';
    if (displayName) {
      const trimmed = displayName.trim();
      const dispUpper = trimmed.toUpperCase();
      if (dispUpper.startsWith('STATE BANK')) return 'SBI';
      if (dispUpper.startsWith('BANK OF BARODA')) return 'BOB';
      if (dispUpper.startsWith('PUNJAB NATIONAL')) return 'PNB';
      return trimmed.split(/\s+/)[0] || 'Bank';
    }
    return code || 'Bank';
  };

  const bankFirstWord = getBankFirstWord(bankCode, selectedBank?.displayName);

  // Dynamic label preview
  const previewName = activeInvestorName || 'Investor Name';
  const previewIdentifier =
    fundingMethod === 'UPI'
      ? (upiId.trim() || 'handle@bank')
      : (accountLastFour.trim() || '••••');

  const generatedLabel =
    fundingMethod === 'UPI'
      ? `${previewName} (${bankFirstWord} - ${previewIdentifier})`
      : `${previewName} (${bankFirstWord} - ****${previewIdentifier})`;

  // Handle Form Submission: hit backend API to store values in DB
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      dematId: true,
      investorName: true,
      mobileNumber: true,
      bankCode: true,
      upiId: true,
      accountLastFour: true,
    });

    if (!canSubmit) return;

    setIsSubmitting(true);

    try {
      const res = await addFundingSource({
        sourceTypeCode: investorType,
        dematAccountId: investorType === 'EXISTING_INVESTOR' ? Number(selectedDematId) : null,
        investorName: activeInvestorName.trim(),
        mobileNumber: investorType === 'OTHER_INVESTOR' ? customMobileNumber.trim() : null,
        bankCode,
        fundingMethodCode: fundingMethod,
        accountLastFour: fundingMethod === 'NETBANKING' ? accountLastFour.trim() : null,
        upiId: fundingMethod === 'UPI' ? upiId.trim() : null,
      });

      if (!res.success) {
        setToast({
          isOpen: true,
          variant: 'error',
          title: 'Failed to add funding source',
          message: res.error || 'Please review the entered payment details and try again.',
        });
        setIsSubmitting(false);
      } else {
        setToast({
          isOpen: true,
          variant: 'success',
          title: 'Funding source created',
          message: `${activeInvestorName}'s funding source has been successfully saved to database.`,
        });
        setTimeout(() => {
          navigate('/funding-sources');
        }, 1200);
      }
    } catch (err: any) {
      setToast({
        isOpen: true,
        variant: 'error',
        title: 'Submission error',
        message: err.message || 'An unexpected error occurred while adding funding source.',
      });
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-8 sm:pb-12">
      {/* Upper-right Pop-up Toast */}
      <Toast
        isOpen={toast.isOpen}
        onClose={() => setToast((prev) => ({ ...prev, isOpen: false }))}
        variant={toast.variant}
        title={toast.title}
        message={toast.message}
        duration={4000}
      />

      {/* Top Header & Breadcrumb */}
      <div>
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <Link to="/funding-sources" className="hover:text-slate-800 transition-colors font-medium">
            Funding Sources
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-medium">Add funding source</span>
        </div>

        <PageHeader
          title="Add funding source"
          description="Connect an investor identity to a reusable bidding payment reference."
          className="flex-row items-start sm:items-center justify-between gap-3"
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/funding-sources')}
              className="flex items-center gap-1.5 shadow-2xs font-semibold px-2.5 sm:px-3 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back to Funding Sources</span>
              <span className="sm:hidden">Back</span>
            </Button>
          }
        />
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column: Compact Form */}
        <div className="lg:col-span-8">
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-7 space-y-4 sm:space-y-5">
              <div className="hidden sm:block">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Investor and payment details
                </h3>
              </div>

              {/* Investor type selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Investor type <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/80 shadow-xs">
                  {(
                    [
                      { code: 'EXISTING_INVESTOR', label: 'Existing investor' },
                      { code: 'OTHER_INVESTOR', label: 'Other investor' },
                    ] as const
                  ).map((opt) => {
                    const isActive = investorType === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          setInvestorType(opt.code);
                          setTouched({});
                        }}
                        className={`py-2 sm:py-1.5 px-3 text-xs font-semibold rounded-lg transition-all text-center ${
                          isActive
                            ? 'bg-white text-[#0e4b3e] border border-emerald-100 shadow-xs font-bold'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Investor Identity Fields */}
                {investorType === 'EXISTING_INVESTOR' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Demat account holder <span className="text-rose-500">*</span>
                    </label>
                    <Select
                      value={selectedDematId ? selectedDematId.toString() : ''}
                      onChange={(e) => {
                        setSelectedDematId(e.target.value ? Number(e.target.value) : '');
                        setTouched((p) => ({ ...p, dematId: true }));
                      }}
                      disabled={isLoadingHolders}
                      options={[
                        {
                          value: '',
                          label: isLoadingHolders ? 'Loading holders...' : 'Select Demat account holder',
                        },
                        ...ownedDematHolders.map((d) => ({
                          value: d.id.toString(),
                          label: d.holderName,
                        })),
                      ]}
                      error={
                        touched.dematId && !selectedDematId
                          ? 'Please select a Demat account holder'
                          : undefined
                      }
                    />
                    <p className="hidden sm:block text-[11px] text-slate-500 mt-1">
                      Select a Demat account associated with your profile.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                      label="Investor name *"
                      value={customInvestorName}
                      onChange={(e) => setCustomInvestorName(e.target.value)}
                      onBlur={() => setTouched((p) => ({ ...p, investorName: true }))}
                      placeholder="Enter investor name"
                      error={
                        touched.investorName && !isNameValid
                          ? 'Investor name must be at least 2 characters'
                          : undefined
                      }
                    />
                    <Input
                      label="Mobile number *"
                      type="tel"
                      inputMode="tel"
                      value={customMobileNumber}
                      maxLength={10}
                      onChange={(e) =>
                        setCustomMobileNumber(e.target.value.replace(/\D/g, ''))
                      }
                      onBlur={() => setTouched((p) => ({ ...p, mobileNumber: true }))}
                      placeholder="10-digit mobile number"
                      error={
                        touched.mobileNumber && !isMobileValid
                          ? 'Enter a valid 10-digit Indian mobile number'
                          : undefined
                      }
                    />
                  </div>
                )}

                {/* Bank and Payment Method Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Bank <span className="text-rose-500">*</span>
                    </label>
                    <Select
                      value={bankCode}
                      onChange={(e) => {
                        setBankCode(e.target.value);
                        setTouched((p) => ({ ...p, bankCode: true }));
                      }}
                      disabled={isLoadingBanks}
                      options={[
                        {
                          value: '',
                          label: isLoadingBanks ? 'Loading banks...' : 'Select Bank',
                        },
                        ...bankList.map((b) => ({
                          value: b.code,
                          label: b.displayName,
                        })),
                      ]}
                      error={
                        touched.bankCode && !bankCode
                          ? 'Please select a bank'
                          : undefined
                      }
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Payment method <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/80 shadow-xs h-[42px] items-center">
                      {(
                        [
                          { code: 'UPI', label: 'UPI' },
                          { code: 'NETBANKING', label: 'Net Banking' },
                        ] as const
                      ).map((opt) => {
                        const isActive = fundingMethod === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => {
                              setFundingMethod(opt.code);
                              setTouched((p) => ({ ...p, upiId: false, accountLastFour: false }));
                            }}
                            className={`py-1.5 px-2.5 text-xs font-semibold rounded-lg transition-all text-center ${
                              isActive
                                ? 'bg-white text-[#0e4b3e] border border-emerald-100 font-bold shadow-xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Payment Identifier Fields */}
                {fundingMethod === 'NETBANKING' ? (
                  <div>
                    <Input
                      label="Account last four digits *"
                      type="text"
                      inputMode="numeric"
                      value={accountLastFour}
                      maxLength={4}
                      onChange={(e) =>
                        setAccountLastFour(e.target.value.replace(/\D/g, ''))
                      }
                      onBlur={() => setTouched((p) => ({ ...p, accountLastFour: true }))}
                      placeholder="Last 4 digits (e.g. 1234)"
                      error={
                        touched.accountLastFour && !isLastFourValid
                          ? 'Must be exactly 4 numeric digits'
                          : undefined
                      }
                      className="font-mono"
                    />
                    <p className="hidden sm:block text-[11px] text-slate-500 mt-1">
                      Enter the last 4 digits of the bank account used for ASBA application block.
                    </p>
                  </div>
                ) : (
                  <div>
                    <Input
                      label="UPI ID *"
                      autoCapitalize="none"
                      autoCorrect="off"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value.trim().toLowerCase())}
                      onBlur={() => setTouched((p) => ({ ...p, upiId: true }))}
                      placeholder="e.g. name@bank"
                      error={
                        touched.upiId && !isUpiValid
                          ? 'Enter a valid UPI ID (e.g. username@bank)'
                          : undefined
                      }
                      className="font-mono"
                    />
                    <p className="hidden sm:block text-[11px] text-slate-500 mt-1">
                      Enter your Virtual Payment Address (VPA) registered with the investor's bank.
                    </p>
                  </div>
                )}

                {/* Mobile Inline Label Preview Bar */}
                <div className="lg:hidden bg-[#f0f9f5] border border-emerald-200/80 rounded-xl px-3.5 py-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold text-emerald-800 uppercase tracking-wider">
                    <span>Label preview</span>
                    <span className="font-medium normal-case text-slate-500">
                      {fundingMethod === 'UPI' ? 'UPI' : 'Net Banking'}
                    </span>
                  </div>
                  <div className="text-xs font-mono font-semibold text-emerald-900 break-all">
                    {generatedLabel}
                  </div>
                </div>

                {/* Form Action Buttons */}
                <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-3 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => navigate('/funding-sources')}
                    className="w-full sm:w-auto sm:order-2"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={!canSubmit}
                    isLoading={isSubmitting}
                    className="w-full sm:w-auto sm:min-w-[150px] sm:order-1"
                  >
                    Add funding source
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Generated label preview (Desktop) */}
        <div className="hidden lg:block lg:col-span-4">
          <Card className="bg-[#f0f9f5] border-emerald-200/90 shadow-xs">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Generated label preview
              </h3>

              {/* Investor Name & Display Label below name */}
              <div className="space-y-1.5">
                <div
                  className={`text-lg font-bold leading-tight ${
                    activeInvestorName ? 'text-slate-900' : 'text-slate-400 italic'
                  }`}
                >
                  {activeInvestorName || 'Investor Name'}
                </div>
                <div className="text-xs font-mono font-medium text-emerald-800 bg-white/80 p-2.5 rounded-lg border border-emerald-200/60 break-all select-all">
                  {generatedLabel}
                </div>
              </div>

              {/* Details table */}
              <div className="border-t border-emerald-200/60 pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Identity link</span>
                  <span className="font-semibold text-slate-900">
                    {investorType === 'EXISTING_INVESTOR'
                      ? selectedDemat?.holderType?.displayName || 'Self'
                      : 'External investor'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Method</span>
                  <span className="font-semibold text-slate-900">
                    {fundingMethod === 'UPI' ? 'UPI' : 'Net Banking'}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                This label is generated from your selections and will appear in application lists.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AddFundingSourcePage;
