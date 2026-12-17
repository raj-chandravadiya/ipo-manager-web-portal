import React, { useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { useData } from '@/context/DataContext';
import type { AccountHolderType, DematAccount } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';

interface EditDematAccountModalProps {
  account: DematAccount | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updated?: DematAccount) => void;
}

interface FormFieldErrors {
  holderName?: string;
  panNumber?: string;
  mobileNumber?: string;
}

export const EditDematAccountModal: React.FC<EditDematAccountModalProps> = ({
  account,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { dematAccounts, updateDematAccount } = useData();

  const [holderType, setHolderType] = useState<AccountHolderType>('FAMILY_FRIEND');
  const [holderName, setHolderName] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && account) {
      setHolderType(account.holderType?.code || 'FAMILY_FRIEND');
      setHolderName(account.holderName || '');
      setPanNumber(account.panNumber || '');
      setMobileNumber(account.mobileNumber || '');
      setFieldErrors({});
      setSubmitError(null);
      setIsSubmitting(false);
    }
  }, [isOpen, account]);

  if (!isOpen || !account) return null;

  const isOwnAccount = account.holderType?.code === 'OWN';

  const clearFieldError = (field: keyof FormFieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) setSubmitError(null);
  };

  const validateForm = (): boolean => {
    const errors: FormFieldErrors = {};

    const trimmedName = holderName.trim();
    if (!trimmedName) {
      errors.holderName = 'Holder name is required';
    } else if (trimmedName.length < 2) {
      errors.holderName = 'Holder name must be at least 2 characters';
    }

    if (holderType !== 'THIRD_PARTY') {
      const trimmedPan = panNumber.trim().toUpperCase();
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
      if (!trimmedPan) {
        errors.panNumber =
          holderType === 'OWN'
            ? 'PAN number is required for Self account'
            : 'PAN number is required for Family / Friend accounts';
      } else if (!panRegex.test(trimmedPan)) {
        errors.panNumber = 'Enter a valid 10-character PAN (e.g. ABCDE1234F)';
      } else {
        const duplicate = dematAccounts.find(
          (d) => d.id !== account.id && d.panNumber && d.panNumber.toUpperCase() === trimmedPan,
        );
        if (duplicate) {
          errors.panNumber = `This PAN is already registered with ${duplicate.holderName}`;
        }
      }
    }

    const trimmedMobile = mobileNumber.trim();
    const mobileRegex = /^[6-9]\d{9}$/;
    if (!trimmedMobile) {
      errors.mobileNumber = 'Mobile number is required';
    } else if (!mobileRegex.test(trimmedMobile)) {
      errors.mobileNumber = 'Enter a valid 10-digit Indian mobile number starting with 6–9';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const payload: {
        holderTypeCode?: 'FAMILY_FRIEND' | 'THIRD_PARTY';
        holderName: string;
        panNumber: string | null;
        mobileNumber: string;
      } = {
        holderName: holderName.trim(),
        panNumber: holderType === 'THIRD_PARTY' ? null : panNumber.trim().toUpperCase(),
        mobileNumber: mobileNumber.trim(),
      };

      if (!isOwnAccount && (holderType === 'FAMILY_FRIEND' || holderType === 'THIRD_PARTY')) {
        payload.holderTypeCode = holderType;
      }

      const res = await updateDematAccount(account.id, payload);
      if (res.success) {
        onSuccess(res.data);
        onClose();
      } else {
        setSubmitError(res.error || 'Failed to update demat account.');
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'An unexpected error occurred while updating.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200/90 shadow-2xl max-w-md w-full p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Edit Demat Account</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Update identity details for{' '}
              <span className="font-semibold text-slate-700">{account.holderName}</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Holder Type */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Holder type</label>
            {isOwnAccount ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                <Badge variant="brand" size="sm">
                  {account.holderType?.displayName || 'Self'}
                </Badge>
                <span className="text-[11px] text-slate-500">Primary workspace account</span>
              </div>
            ) : (
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/80 shadow-xs">
                {[
                  { code: 'FAMILY_FRIEND' as const, label: 'Family / Friend' },
                  { code: 'THIRD_PARTY' as const, label: 'Third Party' },
                ].map((opt) => {
                  const isActive = holderType === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => {
                        setHolderType(opt.code);
                        setFieldErrors((prev) => ({ ...prev, panNumber: undefined }));
                        setSubmitError(null);
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 ${
                        isActive
                          ? 'bg-white text-[#0e4b3e] shadow-xs font-bold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Holder Name */}
          <Input
            label="Holder name"
            required
            placeholder="e.g. Rajesh Patel"
            value={holderName}
            onChange={(e) => {
              setHolderName(e.target.value);
              clearFieldError('holderName');
            }}
            error={fieldErrors.holderName}
          />

          {/* PAN Number (Hidden for THIRD_PARTY) */}
          {holderType !== 'THIRD_PARTY' ? (
            <Input
              label="PAN number"
              required
              placeholder="ABCDE1234F"
              maxLength={10}
              value={panNumber}
              onChange={(e) => {
                setPanNumber(e.target.value.toUpperCase());
                clearFieldError('panNumber');
              }}
              error={fieldErrors.panNumber}
              className="uppercase font-mono"
            />
          ) : (
            <div className="px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500">
              Third-party holder profiles do not store a permanent PAN.
            </div>
          )}

          {/* Mobile Number */}
          <Input
            label="Mobile number"
            required
            placeholder="10-digit mobile number"
            maxLength={10}
            inputMode="numeric"
            value={mobileNumber}
            onChange={(e) => {
              setMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 10));
              clearFieldError('mobileNumber');
            }}
            error={fieldErrors.mobileNumber}
            className="font-mono"
          />

          {submitError && (
            <div className="flex items-start gap-2 p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
              className="w-full sm:w-auto font-semibold"
            >
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
