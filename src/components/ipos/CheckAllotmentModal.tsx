import React, { useEffect, useState } from 'react';
import {
  X,
  Clock,
  ExternalLink,
  Loader2,
  AlertCircle,
  SearchCheck,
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

interface CheckAllotmentModalProps {
  ipo: Pick<IPO, 'id' | 'companyName' | 'status' | 'registrar' | 'registrarUrl'> | null;
  isOpen: boolean;
  onClose: () => void;
  onChecked?: () => void;
}

export const CheckAllotmentModal: React.FC<CheckAllotmentModalProps> = ({
  ipo,
  isOpen,
  onClose,
  onChecked,
}) => {
  const { formatPan } = usePrivacy();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [checkingIds, setCheckingIds] = useState<Record<number, boolean>>({});
  const [resultsByAppId, setResultsByAppId] = useState<Record<number, AllotmentCheckResult>>({});
  const [errorsByAppId, setErrorsByAppId] = useState<Record<number, string>>({});
  const [isBulkChecking, setIsBulkChecking] = useState(false);
  const [manualAllotmentApp, setManualAllotmentApp] = useState<Application | null>(null);

  useEffect(() => {
    if (!isOpen || !ipo?.id) {
      return;
    }

    let isActive = true;
    setLoading(true);
    setLoadError(null);
    setResultsByAppId({});
    setErrorsByAppId({});
    setCheckingIds({});
    setIsBulkChecking(false);

    applicationApi
      .getApplications({ ipoId: ipo.id, limit: 100 })
      .then((res) => {
        if (!isActive) return;
        if (res?.success && res.data?.applications) {
          setApplications(res.data.applications);
        } else {
          setApplications([]);
        }
      })
      .catch((err: any) => {
        if (!isActive) return;
        const apiError = err as ApiError;
        setLoadError(apiError?.message || 'Failed to load your applications for this IPO.');
        setApplications([]);
      })
      .finally(() => {
        if (isActive) {
          setLoading(false);
        }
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

  const checkSingleRow = async (
    app: Application,
    force = false,
  ): Promise<AllotmentCheckResult | null> => {
    setCheckingIds((prev) => ({ ...prev, [app.id]: true }));
    setErrorsByAppId((prev) => {
      const next = { ...prev };
      delete next[app.id];
      return next;
    });

    try {
      const res = await allotmentApi.checkApplicationAllotment(app.id, force);
      if (res?.success && res.data) {
        const result = res.data;
        setResultsByAppId((prev) => ({ ...prev, [app.id]: result }));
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
      setErrorsByAppId((prev) => ({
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

  const handleCheckRow = async (app: Application, force = false) => {
    const res = await checkSingleRow(app, force);
    if (res && (res.status === 'ALLOTTED' || res.status === 'NOT_ALLOTTED')) {
      if (ipo?.id) {
        const refreshed = await applicationApi.getApplications({ ipoId: ipo.id, limit: 100 }).catch(() => null);
        if (refreshed?.success && refreshed.data?.applications) {
          setApplications(refreshed.data.applications);
        }
      }
      onChecked?.();
    }
  };

  const recheckableRows = [...applications];

  const handleCheckAllRows = async () => {
    if (isBulkChecking || recheckableRows.length === 0) return;
    setIsBulkChecking(true);
    const targets = [...recheckableRows];
    try {
      for (const app of targets) {
        await checkSingleRow(app, true);
      }
      if (ipo?.id) {
        const refreshed = await applicationApi.getApplications({ ipoId: ipo.id, limit: 100 }).catch(() => null);
        if (refreshed?.success && refreshed.data?.applications) {
          setApplications(refreshed.data.applications);
        }
      }
      onChecked?.();
    } finally {
      setIsBulkChecking(false);
    }
  };

  const isDefaultAllotmentEligible =
    ipo.status?.code === 'ALLOTTED' || ipo.status?.code === 'LISTED';

  const orderedApplications = [...applications].sort((a, b) => {
    const aRes = resultsByAppId[a.id];
    const bRes = resultsByAppId[b.id];
    const aStatus = aRes?.status ?? a.allotmentCheck?.status ?? null;
    const bStatus = bRes?.status ?? b.allotmentCheck?.status ?? null;
    const aShares =
      aStatus === 'ALLOTTED'
        ? (aRes?.sharesAllotted ?? a.allotmentCheck?.sharesAllotted ?? a.sharesAllotted ?? 0)
        : 0;
    const bShares =
      bStatus === 'ALLOTTED'
        ? (bRes?.sharesAllotted ?? b.allotmentCheck?.sharesAllotted ?? b.sharesAllotted ?? 0)
        : 0;
    const aEligible =
      a.ipo?.status?.code === 'ALLOTTED' ||
      a.ipo?.status?.code === 'LISTED' ||
      isDefaultAllotmentEligible;
    const bEligible =
      b.ipo?.status?.code === 'ALLOTTED' ||
      b.ipo?.status?.code === 'LISTED' ||
      isDefaultAllotmentEligible;
    return (
      getAllotmentSortRank(
        resolveAllotmentBucket({
          effectiveStatus: aStatus,
          sharesAllotted: aShares,
          appStatusCode: a.status?.code,
          isIpoAllotmentEligible: aEligible,
        }),
      ) -
      getAllotmentSortRank(
        resolveAllotmentBucket({
          effectiveStatus: bStatus,
          sharesAllotted: bShares,
          appStatusCode: b.status?.code,
          isIpoAllotmentEligible: bEligible,
        }),
      )
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/70">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <SearchCheck className="w-4 h-4 text-[#0e4b3e] shrink-0" />
              <span>Check Allotment</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 font-medium truncate">
              {ipo.companyName}
              {ipo.registrar ? ` · ${ipo.registrar}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {ipo.registrarUrl && (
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
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-3 sm:space-y-4">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-[#0e4b3e]" />
              <span>Loading your applications...</span>
            </div>
          ) : loadError ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{loadError}</span>
            </div>
          ) : applications.length === 0 ? (
            <div className="py-12 text-center space-y-2 bg-slate-50/70 rounded-xl border border-slate-200/70">
              <p className="text-sm font-semibold text-slate-800">No applications found</p>
              <p className="text-xs text-slate-500">
                You do not have any recorded applications for this IPO yet.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-medium text-slate-500">
                    {applications.length} {applications.length === 1 ? 'application' : 'applications'}
                  </span>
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

                {orderedApplications.map((app) => {
                  const rawPan = (app.panNumber || app.dematAccount?.panNumber || '')
                    .trim()
                    .toUpperCase();
                  const displayPan = formatPan(rawPan, '—').toUpperCase();
                  const isChecking = Boolean(checkingIds[app.id]);
                  const checkResult = resultsByAppId[app.id];
                  const savedCheck = app.allotmentCheck ?? null;
                  const hasAllotmentRecord = Boolean(checkResult || savedCheck);
                  const effectiveStatus = checkResult?.status ?? savedCheck?.status ?? null;
                  const rowError = errorsByAppId[app.id];
                  const allottedCount =
                    effectiveStatus === 'ALLOTTED'
                      ? (checkResult?.sharesAllotted ??
                        savedCheck?.sharesAllotted ??
                        app.sharesAllotted ??
                        0)
                      : 0;
                  const isIpoAllotmentEligible =
                    app.ipo?.status?.code === 'ALLOTTED' ||
                    app.ipo?.status?.code === 'LISTED' ||
                    ipo.status?.code === 'ALLOTTED' ||
                    ipo.status?.code === 'LISTED';
                  const isNotApplied =
                    effectiveStatus === 'NOT_APPLIED' || effectiveStatus === 'NOT_FOUND';
                  const isRegistrarMissing =
                    effectiveStatus === 'NOT_AVAILABLE' ||
                    (effectiveStatus === 'NOT_DECLARED' && isIpoAllotmentEligible);
                  const cardBucket = resolveAllotmentBucket({
                    effectiveStatus,
                    sharesAllotted: allottedCount || app.sharesAllotted,
                    appStatusCode: app.status?.code,
                    isIpoAllotmentEligible,
                  });

                  return (
                    <div
                      key={app.id}
                      className={`rounded-xl border ${getAllotmentCardClasses(cardBucket)} p-3.5 space-y-2.5 shadow-2xs transition-colors`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {app.dematAccount?.holderName || 'Demat Account'}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 mt-0.5 flex-wrap">
                            <CopyPanButton rawPan={rawPan} displayPan={displayPan} className="px-0 py-0 text-[11px] font-medium" />
                            <span>
                              · {(app.sharesApplied || 0).toLocaleString('en-IN')}{' '}
                              {app.sharesApplied === 1 ? 'share' : 'shares'}
                            </span>
                          </div>
                        </div>
                        {app.category?.displayName && (
                          <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                            {app.category.displayName}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                        {rowError ? (
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span className="text-[11px] text-rose-600 font-medium truncate">
                              {rowError}
                            </span>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => void handleCheckRow(app, true)}
                              disabled={isChecking || isBulkChecking}
                              isLoading={isChecking}
                            >
                              Retry
                            </Button>
                          </div>
                        ) : !hasAllotmentRecord ? (
                          <div className="flex justify-end w-full">
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => void handleCheckRow(app)}
                              disabled={isChecking || isBulkChecking}
                              isLoading={isChecking}
                            >
                              {isChecking ? 'Checking...' : 'Check Allotment'}
                            </Button>
                          </div>
                        ) : effectiveStatus === 'ALLOTTED' || allottedCount > 0 ? (
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="font-semibold text-emerald-700">
                              {allottedCount.toLocaleString('en-IN')} Shares Alloted
                              {app.allottedAmount > 0 ? ` · ${formatINR(app.allottedAmount)}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCheckRow(app, true)}
                              disabled={isChecking || isBulkChecking}
                              aria-label="Force recheck allotment"
                              className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e]"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                            </button>
                          </div>
                        ) : isNotApplied ? (
                          <div className="flex items-center justify-between w-full gap-2">
                            <Badge variant="slate" size="sm">
                              Not Applied
                            </Badge>
                            <button
                              type="button"
                              onClick={() => void handleCheckRow(app, true)}
                              disabled={isChecking || isBulkChecking}
                              aria-label="Force recheck allotment"
                              className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e]"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                            </button>
                          </div>
                        ) : isRegistrarMissing ? (
                          <div className="flex items-center justify-between w-full gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setManualAllotmentApp(app)}
                              disabled={isChecking || isBulkChecking}
                            >
                              Manual Allotment
                            </Button>
                            <button
                              type="button"
                              onClick={() => void handleCheckRow(app, true)}
                              disabled={isChecking || isBulkChecking}
                              aria-label="Force recheck allotment"
                              className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e]"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                            </button>
                          </div>
                        ) : effectiveStatus === 'NOT_DECLARED' ? (
                          <div className="flex items-center justify-between w-full gap-2">
                            <Badge variant="amber" size="sm">
                              <Clock className="w-3 h-3 mr-1" />
                              Not Declared
                            </Badge>
                            <button
                              type="button"
                              onClick={() => void handleCheckRow(app, true)}
                              disabled={isChecking || isBulkChecking}
                              aria-label="Force recheck allotment"
                              className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e]"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="font-semibold text-rose-600">Not Alloted</span>
                            <button
                              type="button"
                              onClick={() => void handleCheckRow(app, true)}
                              disabled={isChecking || isBulkChecking}
                              aria-label="Force recheck allotment"
                              className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e]"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">PAN</th>
                    <th className="py-3 px-4">Applied Shares</th>
                    <th className="py-3 px-4">
                      <div className="inline-flex items-center gap-1.5">
                        <span>Allotments</span>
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
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {orderedApplications.map((app) => {
                    const rawPan = (app.panNumber || app.dematAccount?.panNumber || '')
                      .trim()
                      .toUpperCase();
                    const displayPan = formatPan(rawPan, '—').toUpperCase();
                    const isChecking = Boolean(checkingIds[app.id]);
                    const checkResult = resultsByAppId[app.id];
                    const savedCheck = app.allotmentCheck ?? null;
                    const hasAllotmentRecord = Boolean(checkResult || savedCheck);
                    const effectiveStatus = checkResult?.status ?? savedCheck?.status ?? null;
                    const rowError = errorsByAppId[app.id];
                    const allottedCount =
                      effectiveStatus === 'ALLOTTED'
                        ? (checkResult?.sharesAllotted ??
                          savedCheck?.sharesAllotted ??
                          app.sharesAllotted ??
                          0)
                        : 0;

                    const isIpoAllotmentEligible =
                      app.ipo?.status?.code === 'ALLOTTED' ||
                      app.ipo?.status?.code === 'LISTED' ||
                      ipo.status?.code === 'ALLOTTED' ||
                      ipo.status?.code === 'LISTED';
                    const isNotApplied =
                      effectiveStatus === 'NOT_APPLIED' || effectiveStatus === 'NOT_FOUND';
                    const isRegistrarMissing =
                      effectiveStatus === 'NOT_AVAILABLE' ||
                      (effectiveStatus === 'NOT_DECLARED' && isIpoAllotmentEligible);
                    const rowBucket = resolveAllotmentBucket({
                      effectiveStatus,
                      sharesAllotted: allottedCount || app.sharesAllotted,
                      appStatusCode: app.status?.code,
                      isIpoAllotmentEligible,
                    });

                    return (
                      <tr key={app.id} className={`${getAllotmentTableRowClasses(rowBucket)} transition-colors`}>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {app.dematAccount?.holderName || 'Demat Account'}
                          </div>
                          {app.category?.displayName && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {app.category.displayName}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-700 font-medium whitespace-nowrap">
                          <CopyPanButton rawPan={rawPan} displayPan={displayPan} showCopiedLabel />
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          {(app.sharesApplied || 0).toLocaleString('en-IN')}{' '}
                          {app.sharesApplied === 1 ? 'share' : 'shares'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {rowError ? (
                            <div className="space-y-1">
                              <div className="text-[11px] text-rose-600 font-medium whitespace-normal max-w-[200px]">
                                {rowError}
                              </div>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => void handleCheckRow(app, true)}
                                disabled={isChecking || isBulkChecking}
                                isLoading={isChecking}
                              >
                                Retry
                              </Button>
                            </div>
                          ) : !hasAllotmentRecord ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => void handleCheckRow(app)}
                              disabled={isChecking || isBulkChecking}
                              isLoading={isChecking}
                            >
                              {isChecking ? 'Checking...' : 'Check Allotment'}
                            </Button>
                          ) : effectiveStatus === 'ALLOTTED' || allottedCount > 0 ? (
                            <div className="flex items-center gap-2">
                              <div>
                                <div className="font-semibold text-emerald-800">
                                  {allottedCount.toLocaleString('en-IN')}{' '}
                                  {allottedCount === 1 ? 'share' : 'shares'}
                                </div>
                                {app.allottedAmount > 0 && (
                                  <div className="text-[11px] text-emerald-700 font-medium">
                                    {formatINR(app.allottedAmount)}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleCheckRow(app, true)}
                                disabled={isChecking || isBulkChecking}
                                title="Force recheck allotment"
                                aria-label="Force recheck allotment"
                                className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                />
                              </button>
                            </div>
                          ) : isNotApplied ? (
                            <div className="flex items-center gap-2">
                              <Badge variant="slate" size="sm">
                                Not Applied
                              </Badge>
                              <button
                                type="button"
                                onClick={() => void handleCheckRow(app, true)}
                                disabled={isChecking || isBulkChecking}
                                title="Force recheck allotment"
                                aria-label="Force recheck allotment"
                                className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                />
                              </button>
                            </div>
                          ) : isRegistrarMissing ? (
                            <div className="flex items-center gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setManualAllotmentApp(app)}
                                disabled={isChecking || isBulkChecking}
                              >
                                Allotment not found. Add manual
                              </Button>
                              <button
                                type="button"
                                onClick={() => void handleCheckRow(app, true)}
                                disabled={isChecking || isBulkChecking}
                                title="Force recheck allotment"
                                aria-label="Force recheck allotment"
                                className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                />
                              </button>
                            </div>
                          ) : effectiveStatus === 'NOT_DECLARED' ? (
                            <div className="flex items-center gap-2">
                              <Badge variant="amber" size="sm">
                                <Clock className="w-3 h-3 mr-1" />
                                Not Declared
                              </Badge>
                              <button
                                type="button"
                                onClick={() => void handleCheckRow(app, true)}
                                disabled={isChecking || isBulkChecking}
                                title="Force recheck allotment"
                                aria-label="Force recheck allotment"
                                className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-slate-600">0 shares</span>
                              <button
                                type="button"
                                onClick={() => void handleCheckRow(app, true)}
                                disabled={isChecking || isBulkChecking}
                                title="Force recheck allotment"
                                aria-label="Force recheck allotment"
                                className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-[#0e4b3e] hover:border-emerald-300 hover:bg-emerald-50/70 disabled:opacity-40 transition-colors"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${isChecking ? 'animate-spin text-[#0e4b3e]' : ''}`}
                                />
                              </button>
                            </div>
                          )}
                        </td>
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
        onSuccess={async (updatedApp) => {
          if (updatedApp) {
            setResultsByAppId((prev) => {
              const next = { ...prev };
              delete next[updatedApp.id];
              return next;
            });
            setErrorsByAppId((prev) => {
              const next = { ...prev };
              delete next[updatedApp.id];
              return next;
            });
          }
          if (ipo?.id) {
            const refreshed = await applicationApi.getApplications({ ipoId: ipo.id, limit: 100 }).catch(() => null);
            if (refreshed?.success && refreshed.data?.applications) {
              setApplications(refreshed.data.applications);
            }
          }
          onChecked?.();
        }}
      />
    </div>
  );
};
