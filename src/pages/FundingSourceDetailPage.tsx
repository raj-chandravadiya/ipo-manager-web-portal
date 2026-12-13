import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Copy,
  Check,
  CreditCard,
  Smartphone,
  Loader2,
  Trash2,
} from 'lucide-react';
import {
  applicationApi,
  fundingSourceApi,
  type FundingSourceDetailData,
} from '@/services/api';
import type { Application } from '@/types';
import { useData } from '@/context/DataContext';
import { usePrivacy } from '@/context/PrivacyContext';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, getApplicationStatusVariant } from '@/components/ui/Badge';
import { Toast } from '@/components/ui/Toast';
import { ApplicationDetailModal } from '@/components/applications/ApplicationDetailModal';

export const FundingSourceDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { refreshFundingSources } = useData();
  const { formatMobile } = usePrivacy();

  // Funding details loaded directly from Backend API (zero frontend calculations)
  const [source, setSource] = useState<FundingSourceDetailData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [loadingAppId, setLoadingAppId] = useState<number | null>(null);

  // Instant copy checkmarks (no toasts for copying)
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = async (field: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  // Upper-right Pop-up Toast
  const [toast, setToast] = useState<{
    isOpen: boolean;
    variant: 'error' | 'success';
    title: string;
    message: string;
  }>({
    isOpen: false,
    variant: 'error',
    title: '',
    message: '',
  });

  const loadSource = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const res = await fundingSourceApi.getFundingSourceById(Number(id));
      if (res && res.success && res.data) {
        setSource(res.data);
      } else {
        setSource(null);
      }
    } catch (err: any) {
      console.error('Failed to load funding source details:', err);
      setSource(null);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadSource();
  }, [loadSource]);

  // Handle Deletion Confirmation
  const handleConfirmDelete = async () => {
    if (!source) return;
    setIsDeleting(true);
    try {
      const res = await fundingSourceApi.deleteFundingSource(source.id);
      if (res && res.success) {
        setToast({
          isOpen: true,
          variant: 'success',
          title: 'Funding source deleted',
          message: `${source.investorName}'s payment profile has been successfully deleted.`,
        });
        await refreshFundingSources();
        setTimeout(() => {
          navigate('/funding-sources');
        }, 1200);
      } else {
        setToast({
          isOpen: true,
          variant: 'error',
          title: 'Cannot delete funding source',
          message: res?.message || 'Failed to delete funding source.',
        });
      }
    } catch (err: any) {
      setToast({
        isOpen: true,
        variant: 'error',
        title: 'Action failed',
        message: err.message || 'An unexpected error occurred while deleting the funding source.',
      });
    } finally {
      setIsDeleting(false);
      setShowDeleteModal(false);
    }
  };

  const handleOpenApplication = async (applicationId: number) => {
    if (loadingAppId !== null) return;
    setLoadingAppId(applicationId);
    try {
      const res = await applicationApi.getApplicationById(applicationId);
      if (res?.success && res.data) {
        setSelectedApp(res.data);
      } else {
        setToast({
          isOpen: true,
          variant: 'error',
          title: 'Failed to load application',
          message: res?.message || 'Unable to load application details.',
        });
      }
    } catch (err: any) {
      setToast({
        isOpen: true,
        variant: 'error',
        title: 'Failed to load application',
        message: err?.message || 'Unable to load application details.',
      });
    } finally {
      setLoadingAppId(null);
    }
  };

  // Loading skeleton state
  if (isLoading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-pulse">
        <div className="h-4 bg-slate-200 rounded w-48"></div>
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <div className="h-8 bg-slate-200 rounded w-64"></div>
            <div className="h-4 bg-slate-200 rounded w-36"></div>
          </div>
          <div className="h-9 bg-slate-200 rounded w-44"></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-6">
            <div className="h-64 bg-slate-100 rounded-xl border border-slate-200"></div>
            <div className="h-80 bg-slate-100 rounded-xl border border-slate-200"></div>
          </div>
          <div className="lg:col-span-4 space-y-6">
            <div className="h-48 bg-slate-100 rounded-xl border border-slate-200"></div>
            <div className="h-48 bg-slate-100 rounded-xl border border-slate-200"></div>
          </div>
        </div>
      </div>
    );
  }

  // Not Found State
  if (!source) {
    return (
      <div className="p-12 text-center space-y-4 max-w-md mx-auto">
        <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6 text-slate-400" />
        </div>
        <h2 className="text-lg font-bold text-slate-800">Funding Source Not Found</h2>
        <p className="text-xs text-slate-500">
          The requested funding source does not exist or has been removed.
        </p>
        <Button variant="secondary" onClick={() => navigate('/funding-sources')} className="mt-2">
          Back to Funding Sources
        </Button>
      </div>
    );
  }

  // ALL METRICS AND BLOCKS ARE PRE-CALCULATED BY BACKEND
  const linkedApps = source.linkedApplications || [];
  const displayedApps = linkedApps.slice(0, 5);
  const hasMoreThan5 = (source.linkedApplicationsCount ?? linkedApps.length) > 5;
  const isUpi = source.fundingMethod?.code === 'UPI';
  const paymentIdentifier = isUpi
    ? source.upiId
    : source.accountLastFour
    ? `••••${source.accountLastFour}`
    : '—';

  const formattedDate = source.createdAt
    ? new Date(source.createdAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Today';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Upper-right Pop-up Toast */}
      <Toast
        isOpen={toast.isOpen}
        onClose={() => setToast((prev) => ({ ...prev, isOpen: false }))}
        variant={toast.variant}
        title={toast.title}
        message={toast.message}
        duration={4000}
      />

      {/* Top Header & Navigation */}
      <div>
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <Link to="/funding-sources" className="hover:text-slate-800 transition-colors font-medium">
            Funding Sources
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-medium truncate max-w-md">{source.investorName}</span>
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight leading-snug">
                {source.investorName}
              </h1>
              <Badge
                variant={source.sourceType?.code === 'EXISTING_INVESTOR' ? 'brand' : 'slate'}
                size="sm"
              >
                {source.sourceType?.displayName || 'Funding Source'}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 sm:mt-1">
              Added {formattedDate}
            </p>
          </div>

          {/* Top Right Back Button aligned with Title Row */}
          <div className="shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/funding-sources')}
              className="flex items-center gap-1.5 shadow-2xs font-semibold px-2.5 sm:px-3"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back to Funding Sources</span>
              <span className="sm:hidden">Back</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Top 2x2 Spaced White Blocks (Bank/Method, Identifier, Mobile, Linked Apps) */}
      <div className="md:hidden space-y-2.5">
        <div className="grid grid-cols-2 gap-2.5">
          {/* Block 1: Bank & Method */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3.5 space-y-0.5">
            <div className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
              BANK
            </div>
            <div className="flex items-center gap-1.5">
              {isUpi ? (
                <Smartphone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <CreditCard className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              )}
              <span className="text-sm font-bold text-slate-900 truncate">
                {source.bank?.displayName || 'Bank'}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {source.fundingMethod?.displayName || (isUpi ? 'UPI' : 'Net Banking')}
            </div>
          </div>

          {/* Block 2: Payment Identifier */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3.5 space-y-0.5">
            <div className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
              {isUpi ? 'UPI ID' : 'ACCOUNT'}
            </div>
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-sm font-bold font-mono text-slate-900 truncate">
                {paymentIdentifier || '—'}
              </span>
              {paymentIdentifier && paymentIdentifier !== '—' && (
                <button
                  type="button"
                  onClick={() => handleCopy('identifier', paymentIdentifier)}
                  aria-label="Copy identifier"
                  className={`p-1 rounded shrink-0 transition-colors ${
                    copiedField === 'identifier'
                      ? 'text-emerald-700 bg-emerald-50'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  {copiedField === 'identifier' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {isUpi ? 'UPI mandate' : 'ASBA block'}
            </div>
          </div>

          {/* Block 3: Mobile */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3.5 space-y-0.5">
            <div className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
              MOBILE
            </div>
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-sm font-bold font-mono text-slate-900 truncate">
                {formatMobile(source.mobileNumber || source.dematAccount?.mobileNumber, '—')}
              </span>
              {(source.mobileNumber || source.dematAccount?.mobileNumber) && (
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'mobile',
                      (source.mobileNumber || source.dematAccount?.mobileNumber)!,
                    )
                  }
                  aria-label="Copy mobile"
                  className={`p-1 rounded shrink-0 transition-colors ${
                    copiedField === 'mobile'
                      ? 'text-emerald-700 bg-emerald-50'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  {copiedField === 'mobile' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
            <div className="text-[11px] text-slate-500">Contact number</div>
          </div>

          {/* Block 4: Linked Applications */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3.5 space-y-0.5">
            <div className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
              LINKED APPS
            </div>
            <div className="text-base font-bold text-slate-900">
              {source.linkedApplicationsCount ?? 0}
            </div>
            <div className="text-[11px] text-slate-500">
              {source.activeApplicationsCount ?? 0} active
            </div>
          </div>
        </div>

        {/* Display Label Compact Strip */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
              Display Label
            </div>
            <div className="font-mono text-xs font-semibold text-emerald-900 truncate mt-0.5">
              {source.displayLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleCopy('displayLabel', source.displayLabel)}
            aria-label="Copy display label"
            className={`p-1.5 rounded shrink-0 transition-colors ${
              copiedField === 'displayLabel'
                ? 'text-emerald-700 bg-emerald-100'
                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
            }`}
          >
            {copiedField === 'displayLabel' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Linked Demat Account Compact Strip */}
        {source.sourceType?.code === 'EXISTING_INVESTOR' && source.dematAccountId && (
          <Link
            to={`/demat-accounts/${source.dematAccountId}`}
            className="flex items-center justify-between px-3.5 py-2.5 bg-emerald-50/80 rounded-xl border border-emerald-200/80 active:bg-emerald-100/70 transition-colors"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-emerald-800 uppercase tracking-wider">
                Linked Demat Account
              </div>
              <div className="text-xs font-bold text-slate-900 truncate">
                {source.dematAccount?.holderName || source.investorName}
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0e4b3e] shrink-0">
              <span>View</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        )}
      </div>

      {/* 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column: Details & Linked Applications */}
        <div className="lg:col-span-8 space-y-4 sm:space-y-6">
          {/* Funding Source Attributes (Desktop Only) */}
          <Card className="hidden md:block">
            <CardContent className="p-6 space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Payment profile details
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Reference details used for UPI Autopay mandate and ASBA block creation.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Display Label */}
                <div className="md:col-span-2 p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Display Label
                  </div>
                  <div className="flex items-center justify-between mt-1 gap-2">
                    <span className="font-mono text-sm font-semibold text-emerald-900 select-all break-all">
                      {source.displayLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('displayLabel', source.displayLabel)}
                      className={`p-1 rounded transition-colors shrink-0 ${
                        copiedField === 'displayLabel'
                          ? 'text-emerald-700 bg-emerald-100'
                          : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200'
                      }`}
                      title={copiedField === 'displayLabel' ? 'Copied!' : 'Copy label'}
                    >
                      {copiedField === 'displayLabel' ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Bank */}
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Bank
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    {isUpi ? (
                      <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <CreditCard className="w-4 h-4 text-blue-600 shrink-0" />
                    )}
                    <span className="font-semibold text-slate-900 text-sm">
                      {source.bank?.displayName || 'Bank'}
                    </span>
                  </div>
                </div>

                {/* Payment Method */}
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Payment Method
                  </div>
                  <div className="mt-1 font-semibold text-slate-900 text-sm">
                    {source.fundingMethod?.displayName || 'Method'}
                  </div>
                </div>

                {/* Payment Identifier */}
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Payment Identifier
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-mono text-xs font-medium text-slate-900 select-all">
                      {paymentIdentifier}
                    </span>
                    {paymentIdentifier && paymentIdentifier !== '—' && (
                      <button
                        type="button"
                        onClick={() => handleCopy('identifier', paymentIdentifier)}
                        className={`p-1 rounded transition-colors ${
                          copiedField === 'identifier'
                            ? 'text-emerald-700 bg-emerald-100'
                            : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200'
                        }`}
                        title={copiedField === 'identifier' ? 'Copied!' : 'Copy identifier'}
                      >
                        {copiedField === 'identifier' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Mobile Number */}
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Mobile Number
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-mono text-xs font-medium text-slate-900">
                      {formatMobile(source.mobileNumber || source.dematAccount?.mobileNumber, '—')}
                    </span>
                    {(source.mobileNumber || source.dematAccount?.mobileNumber) && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            'mobile',
                            (source.mobileNumber || source.dematAccount?.mobileNumber)!
                          )
                        }
                        className={`p-1 rounded transition-colors ${
                          copiedField === 'mobile'
                            ? 'text-emerald-700 bg-emerald-100'
                            : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200'
                        }`}
                        title={copiedField === 'mobile' ? 'Copied!' : 'Copy mobile'}
                      >
                        {copiedField === 'mobile' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Linked Demat Account if Existing Investor */}
                {source.sourceType?.code === 'EXISTING_INVESTOR' && source.dematAccountId && (
                  <div className="md:col-span-2 p-3 bg-emerald-50/60 rounded-lg border border-emerald-200/80 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider">
                        Linked Demat Account
                      </div>
                      <div className="text-xs font-bold text-slate-900 mt-0.5">
                        {source.dematAccount?.holderName || source.investorName}
                      </div>
                    </div>
                    <Link
                      to={`/demat-accounts/${source.dematAccountId}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0e4b3e] hover:underline"
                    >
                      <span>View Demat Account</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Linked Investment Records */}
          <Card>
            <CardContent className="p-4 sm:p-6 space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                    Linked investment records
                  </h3>
                  <p className="hidden sm:block text-xs text-slate-500 mt-0.5">
                    IPO applications funded or mandated using this payment reference.
                  </p>
                </div>
                <span className="text-xs text-slate-500 font-medium shrink-0">
                  {source.linkedApplicationsCount ?? 0}{' '}
                  {source.linkedApplicationsCount === 1 ? 'record' : 'records'}
                </span>
              </div>

              {displayedApps.length === 0 ? (
                <div className="py-6 sm:py-8 text-center text-slate-400 text-xs border border-slate-200 rounded-lg">
                  No IPO applications have used this funding source yet.
                </div>
              ) : (
                <>
                  {/* Mobile Compact Grouped List */}
                  <div className="md:hidden divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                    {displayedApps.map((app) => {
                      const appStatusCode =
                        app.applicationStatusCode ||
                        (app as any).status?.code ||
                        app.allotmentStatusCode;
                      const appStatusLabel =
                        app.applicationStatus ||
                        (app as any).status?.displayName ||
                        app.ipoStatus;
                      const holderName =
                        app.dematHolderName ||
                        (app as any).dematAccount?.holderName ||
                        source.investorName;
                      const lotsCount = app.lots || (app as any).lotsApplied || 1;

                      return (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => void handleOpenApplication(app.id)}
                          disabled={loadingAppId === app.id}
                          className="w-full text-left px-3.5 py-2.5 space-y-1 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer disabled:opacity-70"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 truncate">
                              <span className="truncate">
                                {app.ipoName || (app as any).ipo?.companyName || 'IPO'}
                              </span>
                              {loadingAppId === app.id && (
                                <Loader2 className="w-3 h-3 animate-spin text-[#0e4b3e] shrink-0" />
                              )}
                            </span>
                            <Badge variant={getApplicationStatusVariant(appStatusCode)} size="sm">
                              {appStatusLabel}
                            </Badge>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {holderName} · {app.category || (app as any).category?.displayName || 'Retail'} ·{' '}
                            {lotsCount} {lotsCount === 1 ? 'lot' : 'lots'}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-4">IPO Name</th>
                          <th className="py-2.5 px-4">Applicant / Demat</th>
                          <th className="py-2.5 px-4">Category</th>
                          <th className="py-2.5 px-4">Lots</th>
                          <th className="py-2.5 px-4 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {displayedApps.map((app) => {
                          const appStatusCode =
                            app.applicationStatusCode ||
                            (app as any).status?.code ||
                            app.allotmentStatusCode;
                          const appStatusLabel =
                            app.applicationStatus ||
                            (app as any).status?.displayName ||
                            app.ipoStatus;
                          const holderName =
                            app.dematHolderName ||
                            (app as any).dematAccount?.holderName ||
                            source.investorName;
                          const lotsCount = app.lots || (app as any).lotsApplied || 1;

                          return (
                            <tr
                              key={app.id}
                              onClick={() => void handleOpenApplication(app.id)}
                              className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                            >
                              <td className="py-3 px-4 font-semibold text-slate-900">
                                <span className="inline-flex items-center gap-1.5 hover:text-[#0e4b3e] transition-colors">
                                  <span>{app.ipoName || (app as any).ipo?.companyName || 'IPO'}</span>
                                  {loadingAppId === app.id && (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0e4b3e] shrink-0" />
                                  )}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-slate-700">{holderName}</td>
                              <td className="py-3 px-4 text-slate-700">
                                {app.category || (app as any).category?.displayName || 'Retail'}
                              </td>
                              <td className="py-3 px-4 font-medium text-slate-700">
                                {lotsCount} {lotsCount === 1 ? 'lot' : 'lots'}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <Badge variant={getApplicationStatusVariant(appStatusCode)} size="sm">
                                  {appStatusLabel}
                                </Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {hasMoreThan5 && (
                <div className="pt-2 border-t border-slate-100 flex justify-center">
                  <Link
                    to={`/applications?search=${encodeURIComponent(source.displayLabel || source.investorName)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0e4b3e] hover:text-[#0b382e] hover:underline transition-colors py-1"
                  >
                    <span>
                      View all applications ({source.linkedApplicationsCount ?? linkedApps.length})
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Record Summary & Delete Protection Card */}
        <div className="lg:col-span-4 space-y-4 sm:space-y-6">
          {/* Record Summary Card (Desktop Only - metrics already visible in mobile top blocks) */}
          <Card className="hidden md:block bg-slate-50 border border-slate-200">
            <CardContent className="p-5 space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Record Summary
              </h4>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500">Investor</span>
                  <span className="font-semibold text-slate-900">{source.investorName}</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500">Linked Applications</span>
                  <span className="font-semibold text-slate-900">
                    {source.linkedApplicationsCount ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500">Active Applications</span>
                  <span className="font-semibold text-slate-900">
                    {source.activeApplicationsCount ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-500">Created On</span>
                  <span className="font-medium text-slate-700">{formattedDate}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Delete Account / Source Protection Card */}
          <Card className="border border-slate-200">
            <CardContent className="p-5 space-y-4">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Delete Funding Source
              </h4>

              {source.isDeletionBlocked ? (
                <div className="space-y-3">
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">Deletion Blocked:</span>{' '}
                      {source.deletionBlockedReason ||
                        `This funding source has ${source.activeApplicationsCount || source.linkedApplicationsCount || 1} linked application(s). Linked sources cannot be deleted.`}
                    </div>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled
                    className="w-full opacity-50 cursor-not-allowed justify-center"
                  >
                    Delete Funding Source
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Permanently delete this funding source from your workspace. Only unlinked funding profiles can be deleted.
                  </p>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setShowDeleteModal(true)}
                    className="w-full justify-center bg-red-600 hover:bg-red-700 text-white font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                    <span>Delete Funding Source</span>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => !isDeleting && setShowDeleteModal(false)}
        >
          <div
            className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200/90 shadow-2xl max-w-md w-full p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Delete Funding Source</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to delete the payment source for{' '}
                  <span className="font-semibold text-slate-900">{source.investorName}</span>
                  ? This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                className="w-full sm:w-auto"
              >
                No, Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleConfirmDelete}
                isLoading={isDeleting}
                className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                Yes, Delete
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Application Detail Modal */}
      <ApplicationDetailModal
        application={selectedApp}
        isOpen={Boolean(selectedApp)}
        onClose={() => setSelectedApp(null)}
        onAllotmentUpdated={() => {
          void loadSource();
          void refreshFundingSources();
        }}
      />
    </div>
  );
};

export default FundingSourceDetailPage;
