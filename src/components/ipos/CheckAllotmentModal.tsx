import React, { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  Clock,
  ExternalLink,
  Loader2,
  AlertCircle,
  SearchCheck,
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

interface CheckAllotmentModalProps {
  ipo: Pick<IPO, 'id' | 'companyName' | 'registrar' | 'registrarUrl'> | null;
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
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [checkingIds, setCheckingIds] = useState<Record<number, boolean>>({});
  const [resultsByAppId, setResultsByAppId] = useState<Record<number, AllotmentCheckResult>>({});
  const [errorsByAppId, setErrorsByAppId] = useState<Record<number, string>>({});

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

  const handleCheckRow = async (app: Application) => {
    setCheckingIds((prev) => ({ ...prev, [app.id]: true }));
    setErrorsByAppId((prev) => {
      const next = { ...prev };
      delete next[app.id];
      return next;
    });

    try {
      const res = await allotmentApi.checkApplicationAllotment(app.id);
      if (res?.success && res.data) {
        const result = res.data;
        setResultsByAppId((prev) => ({ ...prev, [app.id]: result }));
        if (result.status === 'ALLOTTED' || result.status === 'NOT_ALLOTTED') {
          setApplications((prev) =>
            prev.map((row) =>
              row.id === app.id
                ? {
                    ...row,
                    sharesAllotted: result.sharesAllotted,
                  }
                : row,
            ),
          );
          onChecked?.();
        }
      }
    } catch (err: any) {
      const apiError = err as ApiError;
      setErrorsByAppId((prev) => ({
        ...prev,
        [app.id]: apiError?.message || 'Unable to verify allotment right now.',
      }));
    } finally {
      setCheckingIds((prev) => {
        const next = { ...prev };
        delete next[app.id];
        return next;
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4 bg-slate-50/70">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <SearchCheck className="w-4 h-4 text-[#0e4b3e]" />
              <span>Check Allotment</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 font-medium">
              {ipo.companyName}
              {ipo.registrar ? ` · ${ipo.registrar}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {ipo.registrarUrl && (
              <a
                href={ipo.registrarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-2xs"
              >
                <span>Open registrar portal</span>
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
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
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
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">PAN</th>
                    <th className="py-3 px-4">Applied Shares</th>
                    <th className="py-3 px-4">Allotment Result</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {applications.map((app) => {
                    const displayPan = (
                      app.panNumber ||
                      app.dematAccount?.panNumber ||
                      '—'
                    ).toUpperCase();
                    const isChecking = Boolean(checkingIds[app.id]);
                    const checkResult = resultsByAppId[app.id];
                    const rowError = errorsByAppId[app.id];

                    return (
                      <tr key={app.id} className="hover:bg-slate-50/60 transition-colors">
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
                        <td className="py-3.5 px-4 font-mono text-slate-700 font-medium">
                          {displayPan}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          {(app.sharesApplied || 0).toLocaleString('en-IN')} shares
                        </td>
                        <td className="py-3.5 px-4">
                          {rowError ? (
                            <div className="text-[11px] text-rose-600 font-medium">
                              {rowError}
                            </div>
                          ) : checkResult ? (
                            <div>
                              {checkResult.status === 'ALLOTTED' ? (
                                <Badge variant="green" size="sm">
                                  <CheckCircle2 className="w-3 h-3 mr-1" />
                                  Allotted · {checkResult.sharesAllotted} sh
                                </Badge>
                              ) : checkResult.status === 'NOT_ALLOTTED' ? (
                                <Badge variant="slate" size="sm">
                                  <XCircle className="w-3 h-3 mr-1" />
                                  Not Allotted
                                </Badge>
                              ) : checkResult.status === 'NOT_DECLARED' ? (
                                <Badge variant="amber" size="sm">
                                  <Clock className="w-3 h-3 mr-1" />
                                  Not Declared
                                </Badge>
                              ) : (
                                <Badge variant="slate" size="sm">
                                  Not Found
                                </Badge>
                              )}
                            </div>
                          ) : (app.sharesAllotted || 0) > 0 ? (
                            <Badge variant="green" size="sm">
                              Allotted · {app.sharesAllotted} sh
                            </Badge>
                          ) : (
                            <span className="text-slate-400">
                              {app.status?.displayName || 'Pending check'}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleCheckRow(app)}
                            disabled={isChecking}
                            isLoading={isChecking}
                          >
                            {isChecking ? 'Checking...' : 'Check Allotment'}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex justify-end">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
