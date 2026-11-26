import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Toast } from '@/components/ui/Toast';

interface FormFieldErrors {
  holderName?: string;
  panNumber?: string;
  mobileNumber?: string;
}

export const AddDematAccountPage: React.FC = () => {
  const navigate = useNavigate();
  const { dematAccounts, addDematAccount } = useData();

  // Only two types of accounts can be created manually: 'FAMILY_FRIEND' and 'THIRD_PARTY'
  const [holderType, setHolderType] = useState<'FAMILY_FRIEND' | 'THIRD_PARTY'>('FAMILY_FRIEND');
  const [holderName, setHolderName] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');

  // Frontend field validation errors (rendered directly below inputs)
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});

  // Submission & Backend notification state (rendered in upper-right toast)
  const [isSubmitting, setIsSubmitting] = useState(false);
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

  // Clear specific inline field error when user modifies that field
  const handleFieldChange = (
    field: keyof FormFieldErrors,
    value: string,
    setter: (val: string) => void
  ) => {
    setter(value);
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Frontend validation logic - errors appear strictly below input fields
  const validateForm = (): boolean => {
    const errors: FormFieldErrors = {};

    const trimmedName = holderName.trim();
    if (!trimmedName) {
      errors.holderName = 'Holder name is required';
    } else if (trimmedName.length < 2) {
      errors.holderName = 'Holder name must be at least 2 characters';
    }

    if (holderType === 'FAMILY_FRIEND') {
      const trimmedPan = panNumber.trim().toUpperCase();
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
      if (!trimmedPan) {
        errors.panNumber = 'PAN number is required for Family / Friend accounts';
      } else if (!panRegex.test(trimmedPan)) {
        errors.panNumber = 'Enter a valid 10-character PAN (e.g. ABCDE1234F)';
      } else {
        const duplicate = dematAccounts.find(
          (d) => d.panNumber && d.panNumber.toUpperCase() === trimmedPan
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

    // Frontend validation: if invalid, show errors under inputs and halt
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await addDematAccount({
        holderTypeCode: holderType,
        holderName: holderName.trim(),
        panNumber: holderType === 'THIRD_PARTY' ? null : panNumber.trim().toUpperCase(),
        mobileNumber: mobileNumber.trim(),
      });

      if (!res.success) {
        // Backend validation / error displayed in upper-right toast
        setToast({
          isOpen: true,
          variant: 'error',
          title: 'Failed to add account',
          message: res.error || 'Server error occurred while creating Demat account.',
        });
      } else {
        // Success notification displayed in upper-right toast
        setToast({
          isOpen: true,
          variant: 'success',
          title: 'Account created',
          message: `${holderName.trim()} has been successfully added to your workspace.`,
        });

        setTimeout(() => {
          navigate('/demat-accounts');
        }, 1000);
      }
    } catch (err: any) {
      setToast({
        isOpen: true,
        variant: 'error',
        title: 'Action error',
        message: err.message || 'An unexpected error occurred.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Upper-right Pop-up Toast for Backend Error / Success Notifications */}
      <Toast
        isOpen={toast.isOpen}
        onClose={() => setToast((prev) => ({ ...prev, isOpen: false }))}
        variant={toast.variant}
        title={toast.title}
        message={toast.message}
        duration={4000}
      />

      {/* Breadcrumb & Navigation */}
      <div>
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <Link to="/demat-accounts" className="hover:text-slate-800 transition-colors font-medium">
            Demate Accounts
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-medium">Add Demat account</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <PageHeader
            title="Add Demat account"
            description="Create a holder identity for applications and payment references."
          />
          <div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/demat-accounts')}
              className="flex items-center gap-1.5 shadow-2xs font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Demat Accounts</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form */}
        <div className="lg:col-span-8 space-y-6">
          <Card>
            <CardContent className="p-6 md:p-8 space-y-6">
              {/* Holder type selection: small and precise (Requirement 1 & 3) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Holder type <span className="text-rose-500">*</span>
                </label>
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80 shadow-xs">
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
                          if (opt.code === 'THIRD_PARTY') {
                            setPanNumber('');
                          }
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            delete next.panNumber;
                            return next;
                          });
                        }}
                        className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                          isActive
                            ? 'bg-white text-[#0e4b3e] shadow-xs border border-emerald-100 font-bold'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Form Inputs (Requirement 5: FE validation shown strictly below input box) */}
              <form onSubmit={handleSubmit} className="space-y-5 pt-2">
                {holderType === 'FAMILY_FRIEND' ? (
                  <>
                    <Input
                      label="Holder name *"
                      value={holderName}
                      onChange={(e) => handleFieldChange('holderName', e.target.value, setHolderName)}
                      placeholder="e.g. Pooja Sharma"
                      error={fieldErrors.holderName}
                      className="bg-white"
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input
                        label="PAN *"
                        value={panNumber}
                        onChange={(e) => handleFieldChange('panNumber', e.target.value.toUpperCase(), setPanNumber)}
                        placeholder="10-digit PAN (e.g. ABCDE1234F)"
                        error={fieldErrors.panNumber}
                        className="bg-white uppercase font-mono"
                      />
                      <Input
                        label="Mobile *"
                        value={mobileNumber}
                        onChange={(e) => handleFieldChange('mobileNumber', e.target.value, setMobileNumber)}
                        placeholder="10-digit mobile"
                        error={fieldErrors.mobileNumber}
                        className="bg-white"
                      />
                    </div>
                  </>
                ) : (
                  /* Third Party form: name and mobile only */
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                      label="Holder name *"
                      value={holderName}
                      onChange={(e) => handleFieldChange('holderName', e.target.value, setHolderName)}
                      placeholder="e.g. Sneha Desai"
                      error={fieldErrors.holderName}
                      className="bg-white"
                    />
                    <Input
                      label="Mobile *"
                      value={mobileNumber}
                      onChange={(e) => handleFieldChange('mobileNumber', e.target.value, setMobileNumber)}
                      placeholder="10-digit mobile"
                      error={fieldErrors.mobileNumber}
                      className="bg-white"
                    />
                  </div>
                )}

                {/* Submit and Cancel Actions */}
                <div className="flex items-center gap-3 pt-4 border-t border-slate-100">
                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={isSubmitting}
                    className="min-w-[140px]"
                  >
                    Add Demat account
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => navigate('/demat-accounts')}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Ownership Guide (Requirement 7) */}
        <div className="lg:col-span-4 space-y-6">
          <Card>
            <CardContent className="p-6 space-y-5">
              <h3 className="text-sm font-semibold text-slate-900">Ownership guide</h3>

              {/* 1. Self */}
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5">
                  <Badge variant="brand" size="sm">
                    Self
                  </Badge>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  This account is automatically created once you have registered for this portal. Only one primary Self account is maintained per workspace.
                </p>
              </div>

              {/* 2. Family / Friend */}
              <div className="border-t border-slate-100 pt-4 space-y-1.5">
                <div className="inline-flex items-center gap-1.5">
                  <Badge variant="blue" size="sm">
                    Family / Friend
                  </Badge>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  For family members or friends whose IPO applications you manage with their consent. A unique legal PAN and contact mobile number are required.
                </p>
              </div>

              {/* 3. Third Party */}
              <div className="border-t border-slate-100 pt-4 space-y-1.5">
                <div className="inline-flex items-center gap-1.5">
                  <Badge variant="slate" size="sm">
                    Third Party
                  </Badge>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  This is the identity of the person who has multiple accounts in their circle. Only their name and contact mobile number are required; no permanent PAN is stored.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AddDematAccountPage;
