import React, { useEffect, useState } from 'react';
import {
  X,
  FileText,
  Loader2,
  AlertCircle,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import {
  applicationApi,
  allotmentApi,
  type AllotmentCheckResult,
  type ApiError,
} from '@/services/api';
import type { Application, IPO } from '@/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ManualAllotmentModal } from '@/components/applications/ManualAllotmentModal';
import CopyPanButton from '@/components/ui/CopyPanButton';
import { usePrivacy } from '@/context/PrivacyContext';
import { formatINR } from '@/utils/formatters';
import {
  resolveAllotmentBucket,
  getAllotmentSortRank,
  getAllotmentCardClasses,
  getAllotmentTableRowClasses,
} from '@/utils/allotment';

interface IpoApplicationsModalProps {
  ipo: Pick<IPO, 'id' | 'companyName' | 'status' | 'registrar' | 'registrarUrl'> | null;
  initialApplications?: Application[];
  isOpen: boolean;
  onClose: () => void;
  onSelectApplication?: (app: Application) => void;
  onApplicationUpdated?: () => void;
}

export const IpoApplicationsModal: React.FC<IpoApplicationsModalProps> = ({
  ipo,
  initialApplications = [],
  isOpen,
  onClose,
  onSelectApplication,
  onApplicationUpdated,
}) => {
  const { formatPan } = usePrivacy();
  const [applications, setApplications] = useState<Application[]>(initialApplications);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkingIds, setCheckingIds] = useState<Record<number, boolean>>({});
  const [checkResults, setCheckResults] = useState<Record<number, AllotmentCheckResult>>({});
  const [checkErrors, setCheckErrors] = useState<Record<number, string>>({});
  const [isBulkChecking, setIsBulkChecking] = useState(false);
  const [manualAllotmentApp, setManualAllotmentApp] = useState<Application | null>(null);

  useEffect(() => {
    if (!isOpen || !ipo?.id) return;

    let isActive = true;
    setApplications(initialApplications);
    setLoading(true);
    setError(null);
    setCheckingIds({});
    setCheckResults({});
    setCheckErrors({});
    setIsBulkChecking(false);

    applicationApi
      .getApplications({ ipoId: ipo.id, limit: 100 })
      .then((res) => {
        if (!isActive) return;
        if (res?.success && res.data?.applications) {
          setApplications(res.data.applications);
        }
      })
      .catch((err: any) => {
        if (!isActive) return;
        const apiError = err as ApiError;
        if (apiError?.statusCode === 401) {
          setApplications([]);
          setError('Please sign in to view your applications for this IPO.');
        } else {
          setError(apiError?.message || 'Unable to load applications for this IPO.');
        }
      })
      .finally(() => {
        if (isActive) setLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [isOpen, ipo?.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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

  if (!isOpen || !ipo) return null;

  const isAllotmentCheckEligible =
    ipo.status?.code === 'ALLOTTED' || ipo.status?.code === 'LISTED';

  const checkSingleRow = async (
    app: Application,
    force = false,
  ): Promise<AllotmentCheckResult | null> => {
    setCheckingIds((prev) => ({ ...prev, [app.id]: true }));
    setCheckErrors((prev) => {
      const next = { ...prev };
      delete next[app.id];
      return next;
    });

    try {
      const res = await allotmentApi.checkApplicationAllotment(app.id, force);
      if (res?.success && res.data) {
        const result = res.data;
        setCheckResults((prev) => ({ ...prev, [app.id]: result }));
        if (result.status === 'ALLOTTED' || result.status === 'NOT_ALLOTTED') {
          setApplications((prev) =>
            prev.map((row) => {
              if (row.id !== app.id) return row;
              const price = Number(row.ipo?.maxPrice || 0);
              const allottedAmount =
                price > 0
                  ? Number((result.sharesAllotted * price).toFixed(2))
                  : row.allottedAmount;
              const refundAmount = Math.max(
                0,
                Number(((row.appliedAmount || 0) - allottedAmount).toFixed(2)),
              );
              return {
                ...row,
                sharesAllotted: result.sharesAllotted,
                allottedAmount,
                refundAmount,
              };
            }),
          );
        }
        return result;
      }
      return null;
    } catch (err: any) {
      const apiError = err as ApiError;
      setCheckErrors((prev) => ({
        ...prev,
        [app.id]: apiError?.message || 'Unable to verify allotment right now.',
      }));
      return null;
    } finally {
      setCheckingIds((prev) => {
        const next = { ...prev };
        delete next[app.id];
        return next;
      });
    }
  };

  const handleCheckAllotment = async (app: Application, force = false) => {
    const res = await checkSingleRow(app, force);
    if (res && (res.status === 'ALLOTTED' || res.status === 'NOT_ALLOTTED')) {
      const refreshed = await applicationApi.getApplications({ ipoId: ipo.id, limit: 100 }).catch(() => null);
      if (refreshed?.success && refreshed.data?.applications) {
        setApplications(refreshed.data.applications);
      }
      onApplicationUpdated?.();
    }
  };

  const recheckableRows = isAllotmentCheckEligible ? [...applications] : [];

  const handleCheckAllRows = async () => {
    if (isBulkChecking || recheckableRows.length === 0) return;
    setIsBulkChecking(true);
    const targets = [...recheckableRows];
    try {
      for (const app of targets) {
        await checkSingleRow(app, true);
      }
      const refreshed = await applicationApi.getApplications({ ipoId: ipo.id, limit: 100 }).catch(() => null);
      if (refreshed?.success && refreshed.data?.applications) {
        setApplications(refreshed.data.applications);
      }
      onApplicationUpdated?.();
    } finally {
      setIsBulkChecking(false);
    }
  };

  const getStatusBadgeVariant = (
    code?: string,
  ): 'green' | 'amber' | 'blue' | 'brand' | 'slate' => {
    switch (code) {
      case 'LISTED':
      case 'ALLOTTED':
        return 'green';
      case 'SETTLED':
        return 'brand';
      case 'ALLOTMENT':
      case 'PARTIALLY_ALLOTTED':
        return 'amber';
      case 'PENDING':
        return 'blue';
      default:
        return 'slate';
    }
  };

  const orderedApplications = isAllotmentCheckEligible
    ? [...applications].sort((a, b) => {
        const aRes = checkResults[a.id];
        const bRes = checkResults[b.id];
        const aStatus = aRes?.status ?? a.allotmentCheck?.status ?? null;
        const bStatus = bRes?.status ?? b.allotmentCheck?.status ?? null;
        const aShares =
          aStatus === 'ALLOTTED'
            ? (aRes?.sharesAllotted ?? a.allotmentCheck?.sharesAllotted ?? a.sharesAllotted ?? 0)
            : (a.sharesAllotted ?? 0);
        const bShares =
          bStatus === 'ALLOTTED'
            ? (bRes?.sharesAllotted ?? b.allotmentCheck?.sharesAllotted ?? b.sharesAllotted ?? 0)
            : (b.sharesAllotted ?? 0);
        return (
          getAllotmentSortRank(
            resolveAllotmentBucket({
              effectiveStatus: aStatus,
              sharesAllotted: aShares,
              appStatusCode: a.status?.code,
              isIpoAllotmentEligible: isAllotmentCheckEligible,
            }),
          ) -
          getAllotmentSortRank(
            resolveAllotmentBucket({
              effectiveStatus: bStatus,
              sharesAllotted: bShares,
              appStatusCode: b.status?.code,
              isIpoAllotmentEligible: isAllotmentCheckEligible,
            }),
          )
        );
      })
    : applications;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/70">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 flex-wrap">
              <FileText className="w-4 h-4 text-[#0e4b3e] shrink-0" />
              <span>Your Applications</span>
              <Badge variant="slate" size="sm">
                {applications.length} linked
              </Badge>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 font-medium truncate">
              {ipo.companyName}
              {ipo.status?.displayName ? ` · ${ipo.status.displayName}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isAllotmentCheckEligible && ipo.registrarUrl && (
              <a
                href={ipo.registrarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-2xs"
              >
                <span className="hidden sm:inline">Open registrar portal</span>
                <span className="sm:hidden">Registrar</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {loading && applications.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-[#0e4b3e]" />
              <span>Loading your applications...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : applications.length === 0 ? (
            <div className="py-12 text-center space-y-2 bg-slate-50/70 rounded-xl border border-slate-200/70">
              <p className="text-sm font-semibold text-slate-800">No linked applications</p>
              <p className="text-xs text-slate-500">
                You have not submitted any applications for {ipo.companyName} yet.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden space-y-2.5">
                {isAllotmentCheckEligible && (
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => void handleCheckAllRows()}
                      disabled={isBulkChecking || recheckableRows.length === 0}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:text-[#0e4b3e] disabled:opacity-40 transition-colors"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isBulkChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                      />
                      <span>{isBulkChecking ? 'Checking...' : 'Recheck All'}</span>
                    </button>
                  </div>
                )}

                {orderedApplications.map((app) => {
                  const rawPan = (app.panNumber || app.dematAccount?.panNumber || '')
                    .trim()
                    .toUpperCase();
                  const displayPan = formatPan(rawPan, '—').toUpperCase();
                  const hasSold = app.salePrice != null && app.salePrice > 0;
                  const isChecking = Boolean(checkingIds[app.id]);
                  const liveResult = checkResults[app.id];
                  const savedCheck = app.allotmentCheck ?? null;
                  const checkResult =
                    liveResult ??
                    (savedCheck
                      ? {
                          status: savedCheck.status,
                          sharesAllotted: savedCheck.sharesAllotted,
                          sharesApplied: savedCheck.sharesApplied,
                          applicantName: savedCheck.applicantName,
                          applicationNumber: savedCheck.applicationNumber,
                          source: savedCheck.source,
                          checkedAt: savedCheck.checkedAt || '',
                        }
                      : undefined);
                  const allottedCount =
                    checkResult?.status === 'ALLOTTED'
                      ? (checkResult.sharesAllotted || app.sharesAllotted || 0)
                      : !isAllotmentCheckEligible
                        ? (app.sharesAllotted || 0)
                        : 0;
                  const hasAllotted = allottedCount > 0;
                  const rowError = checkErrors[app.id];
                  const canCheckAllotment = isAllotmentCheckEligible && !checkResult;
                  const cardBucket = resolveAllotmentBucket({
                    effectiveStatus: checkResult?.status ?? null,
                    sharesAllotted: allottedCount || app.sharesAllotted,
                    appStatusCode: app.status?.code,
                    isIpoAllotmentEligible: isAllotmentCheckEligible,
                  });

                  const cardClasses =
                    ipo.status?.code === 'ALLOTTED'
                      ? getAllotmentCardClasses(cardBucket)
                      : 'bg-white border-slate-200';

                  return (
                    <div
                      key={app.id}
                      className={`rounded-xl border ${cardClasses} p-3.5 space-y-2.5 shadow-2xs transition-colors`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {app.dematAccount?.holderName || 'Demat Account'}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 mt-0.5 flex-wrap">
                            <CopyPanButton rawPan={rawPan} displayPan={displayPan} className="px-0 py-0 text-[11px] font-medium" />
                            <span>· {app.category?.displayName || app.category?.code || 'Retail'}</span>
                          </div>
                        </div>
                        <Badge variant={getStatusBadgeVariant(app.status?.code)} size="sm">
                          {app.status?.displayName || app.status?.code || 'Pending'}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                        <span className="truncate">
                          {app.lotsApplied} {app.lotsApplied === 1 ? 'Lot' : 'Lots'} ·{' '}
                          {(app.sharesApplied || 0).toLocaleString('en-IN')}{' '}
                          {app.sharesApplied === 1 ? 'share' : 'shares'}
                        </span>
                        <span className="font-semibold text-slate-900 shrink-0">
                          {formatINR(app.appliedAmount)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                        <div className="min-w-0">
                          {rowError ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => void handleCheckAllotment(app, true)}
                              disabled={isChecking || isBulkChecking}
                              isLoading={isChecking}
                            >
                              Retry
                            </Button>
                          ) : hasAllotted ? (
                            <div className="font-semibold text-emerald-700">
                              {(app.sharesAllotted || 0).toLocaleString('en-IN')} Shares Alloted
                              {hasSold && app.netProfit !== undefined && (
                                <span
                                  className={`ml-1.5 ${
                                    app.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                  }`}
                                >
                                  ({app.netProfit >= 0 ? '+' : ''}
                                  {formatINR(app.netProfit)})
                                </span>
                              )}
                            </div>
                          ) : checkResult ? (
                            checkResult.status === 'NOT_ALLOTTED' ? (
                              <span className="font-semibold text-rose-600">Not Alloted</span>
                            ) : checkResult.status === 'NOT_APPLIED' ||
                              checkResult.status === 'NOT_FOUND' ? (
                              <span className="font-semibold text-slate-600">Not Applied</span>
                            ) : checkResult.status === 'NOT_AVAILABLE' ||
                              (checkResult.status === 'NOT_DECLARED' &&
                                isAllotmentCheckEligible) ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setManualAllotmentApp(app)}
                                disabled={isChecking || isBulkChecking}
                              >
                                Manual Allotment
                              </Button>
                            ) : checkResult.status === 'NOT_DECLARED' ? (
                              <span className="font-medium text-amber-700">Not Declared</span>
                            ) : (
                              <span className="font-semibold text-emerald-700">
                                {checkResult.sharesAllotted} Shares Alloted
                              </span>
                            )
                          ) : canCheckAllotment ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleCheckAllotment(app)}
                              disabled={isChecking || isBulkChecking}
                              isLoading={isChecking}
                            >
                              {isChecking ? 'Checking...' : 'Check Allotment'}
                            </Button>
                          ) : (
                            <span className="font-semibold text-rose-600">Not Alloted</span>
                          )}
                        </div>

                        {onSelectApplication && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onSelectApplication(app)}
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            View
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 whitespace-nowrap">
                  <tr>
                    <th className="py-3 px-4">Application & Holder</th>
                    <th className="py-3 px-4">PAN</th>
                    <th className="py-3 px-4">Category / Funding</th>
                    <th className="py-3 px-4">Applied</th>
                    <th className="py-3 px-4">
                      <div className="inline-flex items-center gap-1.5">
                        <span>Allotments</span>
                        {isAllotmentCheckEligible && (
                          <button
                            type="button"
                            onClick={() => void handleCheckAllRows()}
                            disabled={isBulkChecking || recheckableRows.length === 0}
                            title="Force recheck allotment for all applications one by one"
                            aria-label="Force recheck allotment for all applications"
                            className="p-1 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                isBulkChecking ? 'animate-spin text-[#0e4b3e]' : ''
                              }`}
                            />
                          </button>
                        )}
                      </div>
                    </th>
                    <th className="py-3 px-4">Status</th>
                    {onSelectApplication && (
                      <th className="py-3 px-4 text-right">Action</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {orderedApplications.map((app) => {
                    const rawPan = (app.panNumber || app.dematAccount?.panNumber || '')
                      .trim()
                      .toUpperCase();
                    const displayPan = formatPan(rawPan, '—').toUpperCase();
                    const hasSold = app.salePrice != null && app.salePrice > 0;
                    const isChecking = Boolean(checkingIds[app.id]);
                    const liveResult = checkResults[app.id];
                    const savedCheck = app.allotmentCheck ?? null;
                    const checkResult =
                      liveResult ??
                      (savedCheck
                        ? {
                            status: savedCheck.status,
                            sharesAllotted: savedCheck.sharesAllotted,
                            sharesApplied: savedCheck.sharesApplied,
                            applicantName: savedCheck.applicantName,
                            applicationNumber: savedCheck.applicationNumber,
                            source: savedCheck.source,
                            checkedAt: savedCheck.checkedAt || '',
                          }
                        : undefined);
                    const allottedCount =
                      checkResult?.status === 'ALLOTTED'
                        ? (checkResult.sharesAllotted || app.sharesAllotted || 0)
                        : !isAllotmentCheckEligible
                          ? (app.sharesAllotted || 0)
                          : 0;
                    const hasAllotted = allottedCount > 0;
                    const rowError = checkErrors[app.id];
                    const canCheckAllotment = isAllotmentCheckEligible && !checkResult;
                    const rowBucket = resolveAllotmentBucket({
                      effectiveStatus: checkResult?.status ?? null,
                      sharesAllotted: allottedCount || app.sharesAllotted,
                      appStatusCode: app.status?.code,
                      isIpoAllotmentEligible: isAllotmentCheckEligible,
                    });

                    const rowClasses =
                      ipo.status?.code === 'ALLOTTED'
                        ? getAllotmentTableRowClasses(rowBucket)
                        : 'hover:bg-slate-50/60';

                    return (
                      <tr key={app.id} className={`${rowClasses} transition-colors`}>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {app.dematAccount?.holderName || 'Demat Account'}
                          </div>
                          {app.commissionRate > 0 && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {app.commissionRate}% commission
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-700 font-medium whitespace-nowrap">
                          <CopyPanButton rawPan={rawPan} displayPan={displayPan} showCopiedLabel />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-800">
                            {app.category?.displayName || app.category?.code || 'Retail'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 whitespace-normal break-words">
                            {app.fundingSource?.displayLabel || '—'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {formatINR(app.appliedAmount)}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {app.lotsApplied} lot{app.lotsApplied > 1 ? 's' : ''} ·{' '}
                            {(app.sharesApplied || 0).toLocaleString('en-IN')}{' '}
                            {app.sharesApplied === 1 ? 'share' : 'shares'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {rowError ? (
                            <div className="space-y-1.5">
                              <div className="text-[11px] text-rose-600 font-medium whitespace-normal max-w-[180px]">
                                {rowError}
                              </div>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => void handleCheckAllotment(app, true)}
                                disabled={isChecking || isBulkChecking}
                                isLoading={isChecking}
                              >
                                Retry Check
                              </Button>
                            </div>
                          ) : hasAllotted ? (
                            <div className="flex items-center gap-2">
                              <div>
                                <div className="font-semibold text-slate-900">
                                  {(app.sharesAllotted || 0).toLocaleString('en-IN')}{' '}
                                  {app.sharesAllotted === 1 ? 'share' : 'shares'}
                                </div>
                                {hasSold ? (
                                  <div className="text-[11px] mt-0.5">
                                    <span className="text-slate-500">
                                      Sold at {formatINR(app.salePrice!)}
                                    </span>
                                    {app.netProfit !== undefined && (
                                      <span
                                        className={`ml-1.5 font-semibold ${
                                          app.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                        }`}
                                      >
                                        ({app.netProfit >= 0 ? '+' : ''}
                                        {formatINR(app.netProfit)})
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    {formatINR(app.allottedAmount)}
                                  </div>
                                )}
                              </div>
                              {isAllotmentCheckEligible && (
                                <button
                                  type="button"
                                  onClick={() => void handleCheckAllotment(app, true)}
                                  disabled={isChecking || isBulkChecking}
                                  title="Force recheck allotment"
                                  aria-label="Force recheck allotment"
                                  className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                                >
                                  <RefreshCw
                                    className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                  />
                                </button>
                              )}
                            </div>
                          ) : checkResult ? (
                            <div className="flex items-center gap-2">
                              {checkResult.status === 'NOT_ALLOTTED' ? (
                                <Badge variant="slate" size="sm">
                                  <XCircle className="w-3 h-3 mr-1" />
                                  0 shares · Not Allotted
                                </Badge>
                              ) : checkResult.status === 'NOT_APPLIED' ||
                                checkResult.status === 'NOT_FOUND' ? (
                                <Badge variant="slate" size="sm">
                                  Not Applied
                                </Badge>
                              ) : checkResult.status === 'NOT_AVAILABLE' ||
                                (checkResult.status === 'NOT_DECLARED' &&
                                  isAllotmentCheckEligible) ? (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setManualAllotmentApp(app)}
                                  disabled={isChecking || isBulkChecking}
                                >
                                  Allotment not found. Add manual
                                </Button>
                              ) : checkResult.status === 'NOT_DECLARED' ? (
                                <Badge variant="amber" size="sm">
                                  <Clock className="w-3 h-3 mr-1" />
                                  Not Declared
                                </Badge>
                              ) : checkResult.status === 'ALLOTTED' ? (
                                <Badge variant="green" size="sm">
                                  <CheckCircle2 className="w-3 h-3 mr-1" />
                                  {checkResult.sharesAllotted}{' '}
                                  {checkResult.sharesAllotted === 1 ? 'share' : 'shares'} allotted
                                </Badge>
                              ) : (
                                <Badge variant="slate" size="sm">
                                  Not Found
                                </Badge>
                              )}
                              {isAllotmentCheckEligible && (
                                <button
                                  type="button"
                                  onClick={() => void handleCheckAllotment(app, true)}
                                  disabled={isChecking || isBulkChecking}
                                  title="Force recheck allotment"
                                  aria-label="Force recheck allotment"
                                  className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                                >
                                  <RefreshCw
                                    className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                  />
                                </button>
                              )}
                            </div>
                          ) : canCheckAllotment ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleCheckAllotment(app)}
                              disabled={isChecking || isBulkChecking}
                              isLoading={isChecking}
                            >
                              {isChecking ? 'Checking...' : 'Check Allotment'}
                            </Button>
                          ) : (
                            <div className="flex items-center gap-2">
                              <div>
                                <div className="font-semibold text-slate-700">0 shares</div>
                                {app.refundAmount > 0 && (
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    Refund: {formatINR(app.refundAmount)}
                                  </div>
                                )}
                              </div>
                              {isAllotmentCheckEligible && (
                                <button
                                  type="button"
                                  onClick={() => void handleCheckAllotment(app, true)}
                                  disabled={isChecking || isBulkChecking}
                                  title="Force recheck allotment"
                                  aria-label="Force recheck allotment"
                                  className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                                >
                                  <RefreshCw
                                    className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                  />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <Badge variant={getStatusBadgeVariant(app.status?.code)} size="sm">
                            {app.status?.displayName || app.status?.code || 'Pending'}
                          </Badge>
                          {app.settlementStatus?.code === 'PENDING' && (
                            <div className="text-[10px] font-semibold text-amber-700 mt-1">
                              Settlement Pending
                            </div>
                          )}
                        </td>
                        {onSelectApplication && (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => onSelectApplication(app)}
                            >
                              <Eye className="w-3.5 h-3.5 mr-1" />
                              View
                            </Button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 sm:px-6 sm:py-3.5 border-t border-slate-100 bg-slate-50/70 flex justify-end">
          <Button variant="secondary" size="sm" onClick={onClose} className="w-full sm:w-auto">
            Close
          </Button>
        </div>
      </div>

      <ManualAllotmentModal
        isOpen={manualAllotmentApp !== null}
        application={manualAllotmentApp}
        onClose={() => setManualAllotmentApp(null)}
        onSuccess={(updatedApp) => {
          if (updatedApp) {
            setApplications((prev) =>
              prev.map((row) => (row.id === updatedApp.id ? updatedApp : row)),
            );
            setCheckResults((prev) => {
              const next = { ...prev };
              delete next[updatedApp.id];
              return next;
            });
          }
          onApplicationUpdated?.();
        }}
      />
    </div>
  );
};
