import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ChevronDown, HelpCircle } from 'lucide-react';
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
  const [showMobileGuide, setShowMobileGuide] = useState(false);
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

  const renderOwnershipGuideContent = () => (
    <div className="space-y-4 sm:space-y-5">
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
      <div className="border-t border-slate-100 pt-3.5 sm:pt-4 space-y-1.5">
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
      <div className="border-t border-slate-100 pt-3.5 sm:pt-4 space-y-1.5">
        <div className="inline-flex items-center gap-1.5">
          <Badge variant="slate" size="sm">
            Third Party
          </Badge>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          This is the identity of the person who has multiple accounts in their circle. Only their name and contact mobile number are required; no permanent PAN is stored.
        </p>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-8 sm:pb-12">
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
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <Link to="/demat-accounts" className="hover:text-slate-800 transition-colors font-medium">
            Demate Accounts
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-medium">Add Demat account</span>
        </div>

        <PageHeader
          title="Add Demat account"
          description="Create a holder identity for applications and payment references."
          className="flex-row items-start sm:items-center justify-between gap-3"
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/demat-accounts')}
              className="flex items-center gap-1.5 shadow-2xs font-semibold px-2.5 sm:px-3 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back to Demat Accounts</span>
              <span className="sm:hidden">Back</span>
            </Button>
          }
        />
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column: Form */}
        <div className="lg:col-span-8 space-y-4 sm:space-y-6">
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-6">
              {/* Holder type selection */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Holder type <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 sm:inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80 shadow-xs w-full sm:w-auto">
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
                        className={`px-3 sm:px-4 py-2 sm:py-1.5 text-xs font-semibold rounded-lg transition-all text-center ${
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

              {/* Form Inputs */}
              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5 pt-1 sm:pt-2">
                <Input
                  label="Holder name *"
                  value={holderName}
                  onChange={(e) => handleFieldChange('holderName', e.target.value, setHolderName)}
                  placeholder={holderType === 'FAMILY_FRIEND' ? 'e.g. Pooja Sharma' : 'e.g. Sneha Desai'}
                  error={fieldErrors.holderName}
                  className="bg-white"
                />

                <div className={`grid grid-cols-1 ${holderType === 'FAMILY_FRIEND' ? 'md:grid-cols-2' : ''} gap-4`}>
                  {holderType === 'FAMILY_FRIEND' && (
                    <Input
                      label="PAN *"
                      value={panNumber}
                      maxLength={10}
                      autoCapitalize="characters"
                      onChange={(e) =>
                        handleFieldChange('panNumber', e.target.value.toUpperCase(), setPanNumber)
                      }
                      placeholder="e.g. ABCDE1234F"
                      error={fieldErrors.panNumber}
                      className="bg-white uppercase font-mono"
                    />
                  )}
                  <Input
                    label="Mobile *"
                    type="tel"
                    inputMode="tel"
                    maxLength={10}
                    value={mobileNumber}
                    onChange={(e) => handleFieldChange('mobileNumber', e.target.value, setMobileNumber)}
                    placeholder="10-digit mobile"
                    error={fieldErrors.mobileNumber}
                    className="bg-white"
                  />
                </div>

                {/* Submit and Cancel Actions */}
                <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-3 sm:pt-4 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => navigate('/demat-accounts')}
                    className="w-full sm:w-auto sm:order-2"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={isSubmitting}
                    className="w-full sm:w-auto sm:min-w-[140px] sm:order-1"
                  >
                    Add Demat account
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Mobile Collapsible Ownership Guide */}
          <div className="lg:hidden bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
            <button
              type="button"
              onClick={() => setShowMobileGuide((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#0e4b3e]" />
                <span>Ownership guide (Self, Family / Friend, Third Party)</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${
                  showMobileGuide ? 'rotate-180' : ''
                }`}
              />
            </button>
            {showMobileGuide && (
              <div className="px-4 pb-4 pt-2 border-t border-slate-100">
                {renderOwnershipGuideContent()}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Ownership Guide (Desktop) */}
        <div className="hidden lg:block lg:col-span-4 space-y-6">
          <Card>
            <CardContent className="p-6 space-y-5">
              <h3 className="text-sm font-semibold text-slate-900">Ownership guide</h3>
              {renderOwnershipGuideContent()}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AddDematAccountPage;
