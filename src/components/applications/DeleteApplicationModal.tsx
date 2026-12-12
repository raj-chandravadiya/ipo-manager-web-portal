import React, { useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { applicationApi } from '@/services/api';
import type { Application } from '@/types';
import { Button } from '@/components/ui/Button';
import { formatINR } from '@/utils/formatters';

interface DeleteApplicationModalProps {
  application: Application | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (deletedId: number) => void;
}

export const DeleteApplicationModal: React.FC<DeleteApplicationModalProps> = ({
  application,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setIsDeleting(false);
      setErrorMsg(null);
    }
  }, [isOpen, application?.id]);

  if (!isOpen || !application) return null;

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      const res = await applicationApi.deleteApplication(application.id);
      if (res && res.success) {
        onSuccess(application.id);
        onClose();
      } else {
        setErrorMsg(res?.message || 'Failed to delete application.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected error occurred while deleting application.');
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
          <div className="space-y-1 min-w-0">
            <h3 className="text-base font-bold text-slate-900">Delete Application</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to permanently delete the{' '}
              <span className="font-semibold text-slate-900">
                {application.ipo?.companyName || 'IPO'}
              </span>{' '}
              application for{' '}
              <span className="font-semibold text-slate-900">
                {application.dematAccount?.holderName || 'this holder'}
              </span>
              ?
            </p>
            <div className="mt-2 p-2.5 bg-slate-50 border border-slate-200/80 rounded-lg text-[11px] text-slate-600 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span>Status</span>
                <span className="font-semibold text-slate-800">
                  {application.status?.displayName || application.status?.code || 'Unknown'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Applied Amount</span>
                <span className="font-mono font-semibold text-slate-800">
                  {formatINR(application.appliedAmount)}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-red-600 font-medium pt-1">
              All linked allotment checks and calculation records for this application will be removed permanently. This action cannot be undone.
            </p>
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
            className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-semibold"
          >
            Yes, Delete
          </Button>
        </div>
      </div>
    </div>
  );
};

export default DeleteApplicationModal;
