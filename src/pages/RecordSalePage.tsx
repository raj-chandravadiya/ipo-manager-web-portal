import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Info, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { formatINR } from '@/utils/formatters';

export const RecordSalePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { applications, recordSale } = useData();

  const appId = Number(id);
  const app = applications.find((a) => a.id === appId) || applications.find((a) => a.id === 3) || applications[0];

  const allottedShares = app.sharesAllotted || 100;
  const allottedInvestment = app.allottedAmount || 15000;
  const capPrice = app.ipo.maxPrice || 150;
  const commissionRate = app.commissionRate || 15;

  const [salePrice, setSalePrice] = useState<number>(app.salePrice || 225.50);
  const [saleDate, setSaleDate] = useState('08 Oct 2026');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Financial calculations
  const grossRevenue = allottedShares * (salePrice || 0);
  const grossProfit = grossRevenue - allottedInvestment;
  const commissionAmount = grossProfit > 0 && app.applicationType.code === 'THIRD_PARTY'
    ? (grossProfit * commissionRate) / 100
    : 0;
  const netProfit = grossProfit - commissionAmount;
  const netRoi = allottedInvestment > 0 ? (netProfit / allottedInvestment) * 100 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (salePrice <= 0 || isSubmitting) return;

    setIsSubmitting(true);
    const res = await recordSale(app.id, Number(salePrice), saleDate);
    setIsSubmitting(false);

    if (res.success) {
      setSuccessMsg(
        `100 ${app.ipo.companyName} shares sold on ${saleDate} at ₹${salePrice.toFixed(
          2
        )}. Revenue ${formatINR(grossRevenue)}; net profit ${formatINR(netProfit)}. Settlement remains Pending until confirmed.`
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
          <span className="text-slate-900 font-medium">Record share sale</span>
        </div>
        <PageHeader
          title="Record share sale"
          description={`${app.ipo.companyName} · ${app.dematAccount.holderName} · ${app.referenceNumber}`}
          className="flex-row items-start sm:items-center justify-between gap-3"
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/applications/${app.id}`)}
              className="flex items-center gap-1.5 shadow-2xs font-semibold px-2.5 sm:px-3 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back</span>
              <span className="sm:hidden">Back</span>
            </Button>
          }
        />
      </div>

      {successMsg && (
        <Alert variant="success" title="Sale recorded">
          {successMsg}
        </Alert>
      )}

      {/* Historical Scenario Callout */}
      <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 sm:p-4 flex items-start gap-2.5 sm:gap-3 text-sky-950">
        <Info className="w-4 h-4 sm:w-5 sm:h-5 text-sky-600 shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <div className="font-semibold text-sky-900">Historical scenario · 09 Oct 2026</div>
          <div className="text-sky-800 leading-relaxed">
            This screen intentionally uses a later date. The sale took place on 08 Oct 2026 and is not included as a completed SS Retail sale in the 06 Oct Dashboard.
          </div>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column: Allotted Holding & Sale Details */}
        <div className="lg:col-span-8 space-y-4 sm:space-y-6">
          {/* Card 1: Allotted Holding */}
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-5">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">Allotted holding</h3>

              <div className="grid grid-cols-3 gap-2 sm:gap-4 pb-3.5 sm:pb-4 border-b border-slate-100">
                <div>
                  <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Allotted</div>
                  <div className="text-base sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1">
                    {allottedShares} shares
                  </div>
                </div>
                <div>
                  <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Investment</div>
                  <div className="text-base sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1 truncate">
                    {formatINR(allottedInvestment)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Cap price</div>
                  <div className="text-base sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1">
                    ₹{capPrice}
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">IPO listing date</span>
                  <span className="font-semibold text-slate-900">08 Oct 2026</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">Funding / holder</span>
                  <span className="font-semibold text-slate-900">
                    {app.dematAccount.holderName} · {app.fundingSource.bank.code} {app.fundingSource.fundingMethod.displayName}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-600">Application type</span>
                  <span className="font-semibold text-slate-900">
                    {app.applicationType.displayName} / {app.category.displayName}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Sale Details Form */}
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-5">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">Sale details</h3>

              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                      Shares sold
                    </label>
                    <input
                      type="text"
                      disabled
                      value={allottedShares}
                      className="w-full text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-medium"
                    />
                    <div className="text-xs text-slate-500 mt-1">
                      Records sale of the allotted holding
                    </div>
                  </div>

                  <Input
                    label="Sale price per share *"
                    type="number"
                    step="0.05"
                    min="1"
                    value={salePrice}
                    onChange={(e) => setSalePrice(Number(e.target.value))}
                    helperText="Must be greater than zero"
                  />
                </div>

                <Input
                  label="Sale date *"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  helperText="On or after listing (08 Oct); not later than today (09 Oct)."
                />

                <Input
                  label="Commission %"
                  value={commissionRate}
                  disabled
                  helperText="Recorded application commission · Only on positive gross profit"
                />

                {/* Date Validation Example Alert */}
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-3.5 flex items-start gap-2.5 text-rose-950 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-semibold text-rose-900">Date validation example</div>
                    <div className="text-rose-800">
                      07 Oct is before listing and 10 Oct is in the future. Neither date can be saved in this 09 Oct scenario.
                    </div>
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-2">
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
                    disabled={salePrice <= 0 || isSubmitting}
                    isLoading={isSubmitting}
                    className="w-full sm:w-auto sm:min-w-[130px] sm:order-1"
                  >
                    Save sale
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Return Preview & Settlement Prompt */}
        <div className="lg:col-span-4 space-y-4 sm:space-y-6">
          {/* Return Preview Card */}
          <Card className="bg-[#f0f9f5] border-emerald-200">
            <CardContent className="p-4 sm:p-6 space-y-3.5 sm:space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Return preview</h3>
                <div className="text-xs text-emerald-800 font-mono mt-0.5">
                  {allottedShares} shares × ₹{salePrice.toFixed(2)}
                </div>
              </div>

              <div className="border-t border-emerald-200/50 pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Gross revenue</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatINR(grossRevenue, { showDecimals: true })}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Allotted investment</span>
                  <span className="font-mono text-slate-600">
                    – {formatINR(allottedInvestment, { showDecimals: true })}
                  </span>
                </div>
              </div>

              <div className="border-t border-emerald-200/50 pt-2 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Gross profit</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatINR(grossProfit, { showDecimals: true })}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Commission · {commissionRate}%</span>
                  <span className="font-mono text-slate-600">
                    – {formatINR(commissionAmount, { showDecimals: true })}
                  </span>
                </div>
              </div>

              <div className="border-t border-emerald-200/50 pt-3">
                <div className="text-xs text-slate-500">Net profit</div>
                <div className="text-2xl font-bold text-emerald-800 font-mono mt-0.5">
                  {formatINR(netProfit, { showDecimals: true })}
                </div>
                <div className="flex items-center justify-between pt-2 text-xs">
                  <span className="text-slate-600">Net ROI</span>
                  <span className="font-bold text-emerald-800">{netRoi.toFixed(2)}%</span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                {formatINR(netProfit)} ÷ {formatINR(allottedInvestment)} × 100. If gross profit is zero or negative, commission is zero.
              </p>
            </CardContent>
          </Card>

          {/* Next: Settlement Card */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Next: settlement</h3>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">Third-party investor</span>
                  <span className="font-semibold text-slate-900">{app.dematAccount.holderName}</span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-600">After saving sale</span>
                  <span className="font-semibold text-amber-800">Pending</span>
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                Review the capital and profit split, then explicitly mark the investor settlement as complete.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirmation Callout */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-start gap-3 text-emerald-950">
        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="text-xs space-y-0.5">
          <div className="font-semibold text-emerald-900">
            Save confirmation example — sale recorded
          </div>
          <div className="text-emerald-800 leading-relaxed">
            100 SS Retail shares sold on 08 Oct 2026 at ₹225.50. Revenue ₹22,550; net profit ₹6,417.50. Settlement remains Pending until confirmed.
          </div>
        </div>
      </div>
    </div>
  );
};

export default RecordSalePage;
