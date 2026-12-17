import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useData } from '@/context/DataContext';
import type { DematAccount } from '@/types';
import { Button } from '@/components/ui/Button';

interface DeleteDematAccountModalProps {
  account: DematAccount | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (deletedId: number, forceDeleted: boolean) => void;
}

export const DeleteDematAccountModal: React.FC<DeleteDematAccountModalProps> = ({
  account,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { deleteDematAccount } = useData();
  const [isDeleting, setIsDeleting] = useState(false);
  const [forceConfirmed, setForceConfirmed] = useState(false);
  const [forceRequiredFromError, setForceRequiredFromError] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setIsDeleting(false);
      setForceConfirmed(false);
      setForceRequiredFromError(false);
      setErrorMsg(null);
    }
  }, [isOpen, account?.id]);

  if (!isOpen || !account) return null;

  const linkedAppsCount = account.linkedApplicationsCount ?? 0;
  const linkedFundingCount = account.linkedFundingSourcesCount ?? 0;
  const requiresForceDelete = Boolean(
    account.isDeletionBlocked ||
      linkedAppsCount > 0 ||
      linkedFundingCount > 0 ||
      forceRequiredFromError,
  );

  const handleConfirmDelete = async () => {
    if (requiresForceDelete && !forceConfirmed) return;

    setIsDeleting(true);
    setErrorMsg(null);

    try {
      const res = await deleteDematAccount(account.id, requiresForceDelete);
      if (res.success) {
        onSuccess(account.id, requiresForceDelete);
        onClose();
      } else {
        const msg = res.error || 'Failed to delete Demat account.';
        if (
          !requiresForceDelete &&
          /linked|application|funding source/i.test(msg)
        ) {
          setForceRequiredFromError(true);
          setErrorMsg(null);
        } else {
          setErrorMsg(msg);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected error occurred while deleting the account.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={() => !isDeleting && onClose()}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200/90 shadow-2xl max-w-md w-full p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>

          <div className="space-y-1.5 min-w-0 flex-1">
            <h3 className="text-base font-bold text-slate-900">
              {requiresForceDelete ? 'Force Delete Demat Account' : 'Delete Demat Account'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-slate-900">{account.holderName}</span>? This
              action cannot be undone.
            </p>

            {requiresForceDelete && (
              <div className="mt-2 space-y-2.5">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-950 space-y-1.5">
                  <div className="font-semibold text-amber-900">
                    Associated records will also be removed
                  </div>
                  {(linkedAppsCount > 0 || linkedFundingCount > 0) && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-amber-800">
                      {linkedAppsCount > 0 && (
                        <span>
                          • <strong className="font-semibold">{linkedAppsCount}</strong> linked{' '}
                          {linkedAppsCount === 1 ? 'application' : 'applications'}
                        </span>
                      )}
                      {linkedFundingCount > 0 && (
                        <span>
                          • <strong className="font-semibold">{linkedFundingCount}</strong> linked{' '}
                          funding {linkedFundingCount === 1 ? 'source' : 'sources'}
                        </span>
                      )}
                    </div>
                  )}
                  <p className="text-amber-800 leading-relaxed">
                    Force delete will permanently remove all IPO applications, allotment check
                    records, and associated data linked to this demat account.
                  </p>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-red-200 bg-red-50/70 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={forceConfirmed}
                    onChange={(e) => setForceConfirmed(e.target.checked)}
                    disabled={isDeleting}
                    className="mt-0.5 h-4 w-4 rounded border-red-300 text-red-600 focus:ring-red-500 cursor-pointer shrink-0"
                  />
                  <span className="text-xs font-medium text-red-900 leading-snug">
                    Force delete this demat account along with all its applications, allotment
                    check records, and associated funding sources.
                  </span>
                </label>
              </div>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-slate-100">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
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
            disabled={requiresForceDelete && !forceConfirmed}
            className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-50"
          >
            {requiresForceDelete ? 'Yes, Force Delete' : 'Yes, Delete'}
          </Button>
        </div>
      </div>
    </div>
  );
};
