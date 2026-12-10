import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Info, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { formatINR } from '@/utils/formatters';

export const RecordRefundPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { applications, recordRefund } = useData();

  const appId = Number(id);
  const app = applications.find((a) => a.id === appId) || applications.find((a) => a.id === 2) || applications[0];

  const defaultRefundDue = app.refundAmount > 0 ? app.refundAmount : Math.max(0, app.appliedAmount - app.allottedAmount);
  const [refundAmount, setRefundAmount] = useState<number>(defaultRefundDue);
  const [isConfirmed, setIsConfirmed] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfirmed || refundAmount <= 0 || isSubmitting) return;

    setIsSubmitting(true);
    const res = await recordRefund(app.id, Number(refundAmount));
    setIsSubmitting(false);

    if (res.success) {
      setSuccessMsg(
        `${app.referenceNumber} · ${app.dematAccount.holderName}. Capital release recorded; refund status changes from Pending to Received. The allotted holding remains ${app.sharesAllotted} shares / ${formatINR(
          app.allottedAmount
        )}.`
      );
      setTimeout(() => {
        navigate(`/applications/${app.id}`);
      }, 1500);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-8 sm:pb-12">
      {/* Breadcrumb & Navigation */}
      <div>
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <Link to="/applications" className="hover:text-slate-800 transition-colors">
            Applications
          </Link>
          <span>/</span>
          <span className="text-slate-600">{app.referenceNumber}</span>
          <span>/</span>
          <span className="text-slate-900 font-medium">Record refund</span>
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight">Record refund</h1>
              <Badge variant="amber" size="sm">
                Refund pending
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 sm:mt-1">
              {app.ipo.companyName} · {app.dematAccount.holderName} · {app.referenceNumber}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/applications/${app.id}`)}
            className="flex items-center gap-1.5 shadow-2xs font-semibold px-2.5 sm:px-3 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </Button>
        </div>
      </div>

      {successMsg && (
        <Alert variant="success" title="Refund recorded">
          {successMsg}
        </Alert>
      )}

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column: Original Bid & Confirmation Form */}
        <div className="lg:col-span-8 space-y-4 sm:space-y-6">
          {/* Card 1: Original Bid and Allotment */}
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-5">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">Original bid and allotment</h3>

              <div className="grid grid-cols-2 gap-3 sm:gap-6 pb-3.5 sm:pb-4 border-b border-slate-100">
                <div>
                  <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Applied / funded</div>
                  <div className="text-lg sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1 truncate">
                    {formatINR(app.appliedAmount)}
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                    {app.lotsApplied} lots · {app.sharesApplied} shares
                  </div>
                </div>

                <div>
                  <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Allotted</div>
                  <div className="text-lg sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1 truncate">
                    {formatINR(app.allottedAmount)}
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                    {app.sharesAllotted} shares at ₹{app.ipo.maxPrice}
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">Demat holder</span>
                  <span className="font-semibold text-slate-900">
                    {app.dematAccount.holderName} · {app.dematAccount.holderType.displayName}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">Funding reference</span>
                  <span className="font-semibold text-slate-900">
                    {app.fundingSource.displayLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">Allotment result</span>
                  <span className="font-semibold text-slate-900">{app.status.displayName}</span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-600">Refund due</span>
                  <span className="font-bold text-slate-900">{formatINR(defaultRefundDue)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Confirm Received / Unblocked Capital */}
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-5">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                Confirm received / unblocked capital
              </h3>

              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
                <Input
                  label="Refund amount *"
                  type="number"
                  min={1}
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(Number(e.target.value))}
                  helperText={`Defaults to ${formatINR(app.appliedAmount)} applied – ${formatINR(
                    app.allottedAmount
                  )} allotted. A positive override is permitted for the actual refund.`}
                />

                <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 flex items-start gap-3 text-sky-950">
                  <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-0.5">
                    <div className="font-semibold text-sky-900">Positive amount required</div>
                    <div className="text-sky-800">
                      Zero and negative refund amounts are invalid. Check the bank's release record before using an override.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-1">
                  <input
                    type="checkbox"
                    id="confirmCheck"
                    checked={isConfirmed}
                    onChange={(e) => setIsConfirmed(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-[#0e4b3e] focus:ring-[#0e4b3e] w-4 h-4 cursor-pointer"
                  />
                  <label htmlFor="confirmCheck" className="text-xs text-slate-700 cursor-pointer">
                    I confirm that the investor's capital has been refunded or unblocked by the bank.
                  </label>
                </div>

                <p className="text-xs text-slate-500">
                  This records receipt; it does not initiate a refund or move money.
                </p>

                <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => navigate(`/applications/${app.id}`)}
                    className="w-full sm:w-auto sm:order-2"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={!isConfirmed || refundAmount <= 0 || isSubmitting}
                    isLoading={isSubmitting}
                    className="w-full sm:w-auto sm:min-w-[170px] sm:order-1"
                  >
                    Confirm refund received
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Refund Preview & Other Refund States */}
        <div className="lg:col-span-4 space-y-4 sm:space-y-6">
          {/* Refund Preview Card */}
          <Card className="bg-[#f0f9f5] border-emerald-200">
            <CardContent className="p-4 sm:p-6 space-y-3.5 sm:space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Refund preview</h3>
                <div className="text-xs text-slate-500 mt-0.5">Capital to unblock</div>
                <div className="text-2xl font-bold text-emerald-800 mt-1">
                  {formatINR(refundAmount)}
                </div>
              </div>

              <div className="border-t border-emerald-200/50 pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Original bid</span>
                  <span className="font-mono text-slate-900">{formatINR(app.appliedAmount)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Allotted capital retained</span>
                  <span className="font-mono text-slate-900">{formatINR(app.allottedAmount)}</span>
                </div>
              </div>

              <div className="border-t border-emerald-200/50 pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Current status</span>
                  <span className="font-semibold text-amber-800">Pending</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">After confirmation</span>
                  <span className="font-semibold text-emerald-800">Received</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Settlement</span>
                  <span className="text-slate-500">Not required</span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                Normal applications do not require third-party settlement.
              </p>
            </CardContent>
          </Card>

          {/* Other Refund States Card */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Other refund states</h3>

              {/* State 1 */}
              <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-sky-900">
                  <Info className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>No refund due</span>
                </div>
                <div className="text-sky-800 leading-relaxed">
                  APP-SS-101: 100 of 100 shares allotted. Refund is Not applicable; recording is disabled.
                </div>
              </div>

              {/* State 2 */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Already received</span>
                </div>
                <div className="text-emerald-800 leading-relaxed">
                  APP-KF-091: ₹15,000 received. Another refund cannot be recorded.
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirmation Callout */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-start gap-3 text-emerald-950">
        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="text-xs space-y-0.5">
          <div className="font-semibold text-emerald-900">
            Confirmation example — ₹15,000 refund received
          </div>
          <div className="text-emerald-800 leading-relaxed">
            APP-SS-102 · Pooja Sharma. Capital release recorded; refund status changes from Pending to Received. The allotted holding remains 100 shares / ₹15,000.
          </div>
        </div>
      </div>
    </div>
  );
};

export default RecordRefundPage;
