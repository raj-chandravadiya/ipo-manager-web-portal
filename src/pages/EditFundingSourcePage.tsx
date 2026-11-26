import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { AlertTriangle, AlertCircle, ArrowLeft, CheckCircle2, CreditCard, Smartphone } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';

const BANK_OPTIONS = [
  { value: 'ICICI', label: 'ICICI Bank' },
  { value: 'HDFC', label: 'HDFC Bank' },
  { value: 'SBI', label: 'State Bank of India' },
  { value: 'AXIS', label: 'Axis Bank' },
  { value: 'KOTAK', label: 'Kotak Mahindra Bank' },
  { value: 'PNB', label: 'Punjab National Bank' },
  { value: 'BOB', label: 'Bank of Baroda' },
  { value: 'OTHER', label: 'Other Bank' },
];

export const EditFundingSourcePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { fundingSources, updateFundingSource, deleteFundingSource, applications } = useData();

  const sourceId = Number(id);
  const source = fundingSources.find((f) => f.id === sourceId) || fundingSources[1] || fundingSources[0];

  const [bankCode, setBankCode] = useState<string>(source?.bank.code || 'ICICI');
  const [fundingMethod, setFundingMethod] = useState<'UPI' | 'NETBANKING'>(
    source?.fundingMethod.code === 'UPI' ? 'UPI' : 'NETBANKING'
  );
  const [accountLastFour, setAccountLastFour] = useState(source?.accountLastFour || '3318');
  const [upiId, setUpiId] = useState(source?.upiId || 'pooja@icici');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (source) {
      setBankCode(source.bank.code);
      setFundingMethod(source.fundingMethod.code as any);
      setAccountLastFour(source.accountLastFour || '3318');
      setUpiId(source.upiId || 'pooja@icici');
    }
  }, [source]);

  if (!source) {
    return (
      <div className="p-8 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">Funding Source Not Found</h2>
        <Button variant="secondary" onClick={() => navigate('/funding-sources')}>
          Back to Funding Sources
        </Button>
      </div>
    );
  }

  // Linked applications count
  const linkedAppsCount = source.linkedApplicationsCount ?? 3;
  const isDeletionBlocked = linkedAppsCount > 0;

  // Active bank label
  const activeBankLabel =
    BANK_OPTIONS.find((b) => b.value === bankCode)?.label || `${bankCode} Bank`;

  // Dynamically generated label preview
  const livePreviewLabel =
    fundingMethod === 'UPI'
      ? `${activeBankLabel} · UPI · ${upiId || 'name@bank'}`
      : `${activeBankLabel} · ASBA · ••••${accountLastFour || '0000'}`;

  // Validations
  const isLastFourValid = /^\d{4}$/.test(accountLastFour.trim());
  const isUpiValid = /^[\w.\-_]+@[\w.\-_]+$/.test(upiId.trim());

  const canSubmit =
    !isSubmitting &&
    (fundingMethod === 'NETBANKING' ? isLastFourValid : isUpiValid);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setErrorMsg(null);
    setIsSubmitting(true);

    const res = await updateFundingSource(source.id, {
      bankCode,
      fundingMethodCode: fundingMethod,
      accountLastFour: fundingMethod === 'NETBANKING' ? accountLastFour.trim() : null,
      upiId: fundingMethod === 'UPI' ? upiId.trim() : null,
    });

    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Failed to update funding source');
    } else {
      setSuccessMsg('Funding source details updated successfully');
      setTimeout(() => {
        setSuccessMsg(null);
      }, 3000);
    }
  };

  const handleDelete = async () => {
    if (isDeletionBlocked) return;
    if (!window.confirm(`Are you sure you want to delete ${source.displayLabel}?`)) return;

    setIsDeleting(true);
    const res = await deleteFundingSource(source.id);
    setIsDeleting(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Failed to delete funding source');
    } else {
      navigate('/funding-sources');
    }
  };

  const formattedDate = source.createdAt
    ? new Date(source.createdAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '12 Sep 2026';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Breadcrumb & Navigation */}
      <div>
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
          <Link to="/funding-sources" className="hover:text-slate-800 transition-colors">
            Funding Source
          </Link>
          <span>/</span>
          <span className="text-slate-600">
            {source.investorName} · {source.bank.code}
          </span>
          <span>/</span>
          <span className="text-slate-900 font-medium">Edit</span>
        </div>
        <PageHeader
          title="Edit funding source"
          description="Maintain payment details while preserving the linked application history."
        />
      </div>

      {successMsg && (
        <Alert
          variant="success"
          title="Changes saved"
        >
          {successMsg}
        </Alert>
      )}

      {errorMsg && (
        <Alert
          variant="error"
          title="Action error"
        >
          {errorMsg}
        </Alert>
      )}

      {/* 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form & Linked applications */}
        <div className="lg:col-span-8 space-y-6">
          {/* Main Edit Form Card */}
          <Card>
            <CardContent className="p-6 md:p-8 space-y-6">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Payment reference</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {source.referenceCode} · Created {formattedDate}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Investor (Fixed read-only container as shown in screenshot) */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Investor</label>
                  <div className="w-full text-xs md:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-slate-700 font-medium select-none cursor-not-allowed">
                    {source.investorName} · {source.sourceType.displayName}
                  </div>
                </div>

                {/* Bank Select */}
                <Select
                  label="Bank *"
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  options={BANK_OPTIONS}
                />

                {/* Payment Method Segmented Control */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Payment method <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2 bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                    {(
                      [
                        { code: 'UPI', label: 'UPI' },
                        { code: 'NETBANKING', label: 'Net Banking (ASBA)' },
                      ] as const
                    ).map((opt) => {
                      const isActive = fundingMethod === opt.code;
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => setFundingMethod(opt.code)}
                          className={`py-2 px-3 text-xs md:text-sm font-medium rounded-md transition-all text-center ${
                            isActive
                              ? 'bg-[#e8f5ee] text-[#0e4b3e] border border-[#0e4b3e] shadow-sm font-semibold'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Conditional Account Last Four / UPI ID */}
                {fundingMethod === 'NETBANKING' ? (
                  <Input
                    label="Account last four digits *"
                    value={accountLastFour}
                    maxLength={4}
                    onChange={(e) => setAccountLastFour(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g. 3318"
                    helperText="Exactly four digits · No full account number is stored"
                    error={!isLastFourValid && accountLastFour ? 'Must be exactly 4 digits' : undefined}
                    className="font-mono text-base"
                  />
                ) : (
                  <Input
                    label="UPI ID *"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. name@bank"
                    helperText="Valid UPI ID · name@bank"
                    error={!isUpiValid && upiId ? 'Invalid UPI format' : undefined}
                    className="font-mono text-sm"
                  />
                )}

                <p className="text-xs text-slate-500 leading-relaxed">
                  If you switch to UPI, enter a valid UPI ID instead. The generated label updates with bank, method and payment details.
                </p>

                {/* Action Buttons */}
                <div className="flex items-center gap-3 pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={!canSubmit}
                    isLoading={isSubmitting}
                    className="min-w-[130px]"
                  >
                    Save changes
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => navigate('/funding-sources')}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Linked Applications Table Card */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Linked applications</h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">IPO</th>
                      <th className="py-2.5 px-4">Application</th>
                      <th className="py-2.5 px-4">Amount</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        SS Retail Limited
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        APP-SS-102
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        ₹30,000
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-amber-700 font-medium bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60">
                          Partially allotted
                        </span>
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        Aruna Industries
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        APP-AR-062
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        ₹15,000
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        Closed record
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        Meridian Systems
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        APP-MS-041
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        ₹15,000
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        Closed record
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Display label preview & Delete guard */}
        <div className="lg:col-span-4 space-y-6">
          {/* Display Label Preview Card */}
          <Card className="bg-[#f0f9f5] border-emerald-200/80">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Display label preview</h3>

              <div className="space-y-1">
                <div className="text-lg font-bold text-slate-900">{source.investorName}</div>
                <div className="text-xs font-medium text-slate-700 font-mono">
                  {livePreviewLabel}
                </div>
              </div>

              <div className="border-t border-emerald-200/50 pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Investor type</span>
                  <span className="font-semibold text-slate-900">
                    {source.sourceType.code === 'EXISTING_INVESTOR' ? 'Existing' : 'Other'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Owned holder</span>
                  <span className="font-semibold text-slate-900">{source.investorName}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Delete Funding Source Card */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Delete funding source</h3>

              {isDeletionBlocked ? (
                <>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 flex items-start gap-2.5 text-amber-950 text-xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="font-semibold text-amber-900">Deletion blocked</div>
                      <div className="text-amber-800 leading-relaxed">
                        {linkedAppsCount} applications use this funding reference. Linked funding sources cannot be deleted.
                      </div>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    disabled
                    className="w-full bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-75"
                  >
                    Delete funding source
                  </Button>

                  <p className="text-xs text-slate-500 leading-relaxed">
                    You can edit payment details. The investor relationship and historical links stay intact.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-600">
                    This funding source has no active application links. You can safely delete it.
                  </p>
                  <Button
                    type="button"
                    variant="danger"
                    isLoading={isDeleting}
                    onClick={handleDelete}
                    className="w-full"
                  >
                    Delete funding source
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default EditFundingSourcePage;
