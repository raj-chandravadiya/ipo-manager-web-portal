import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Info, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { usePrivacy } from '@/context/PrivacyContext';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { formatINR } from '@/utils/formatters';

export const SettlementPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { applications, updateSettlement } = useData();
  const { formatPan, formatMobile } = usePrivacy();

  const appId = Number(id);
  const app = applications.find((a) => a.id === appId) || applications.find((a) => a.id === 3) || applications[2];

  const [isConfirmed, setIsConfirmed] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Financial figures
  const appliedAmount = app.appliedAmount || 15000;
  const actualFunded = app.actualFundedAmount || 15000;
  const allottedAmount = app.allottedAmount || 15000;
  const salePrice = app.salePrice || 225.50;
  const grossRevenue = app.grossRevenue || 22550;
  const grossProfit = app.grossProfit || 7550;
  const commissionRetained = app.commissionAmount || 1132.50;
  const netProfit = app.netProfit || 6417.50;
  const totalDueToInvestor = allottedAmount + netProfit; // 15,000 + 6,417.50 = 21,417.50
  const netRoi = allottedAmount > 0 ? (netProfit / allottedAmount) * 100 : 42.78;

  const isAlreadySettled = app.settlementStatus.code === 'SETTLED';

  const handleSubmit = async () => {
    if (!isConfirmed || isSubmitting) return;

    setIsSubmitting(true);
    const res = await updateSettlement(app.id, 'SETTLED');
    setIsSubmitting(false);

    if (res.success) {
      setSuccessMsg(
        `${app.referenceNumber} · ${formatINR(
          totalDueToInvestor,
          { showDecimals: true }
        )} settled with ${app.dematAccount.holderName}. Status: Settled. ${formatINR(
          commissionRetained,
          { showDecimals: true }
        )} commission retained; the sale and allotment records remain unchanged.`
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
          <span className="text-slate-900 font-medium">Settlement</span>
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight">
                Settle investor application
              </h1>
              <Badge variant={isAlreadySettled ? 'green' : 'amber'} size="sm">
                {isAlreadySettled ? 'Settled' : 'Settlement pending'}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 sm:mt-1">
              {app.ipo.companyName} · {app.referenceNumber} · Post-sale settlement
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
        <Alert variant="success" title="Settlement finalized">
          {successMsg}
        </Alert>
      )}

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column: Relationship & Financial Breakdown */}
        <div className="lg:col-span-8 space-y-4 sm:space-y-6">
          {/* Card 1: Investor and Account Relationship */}
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-3 sm:space-y-4">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                Investor and account relationship
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Demat holder</span>
                  <span className="font-semibold text-slate-900">{app.dematAccount.holderName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Funding investor</span>
                  <span className="font-semibold text-slate-900">
                    {app.fundingSource.investorName} · {app.fundingSource.sourceType.displayName}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Holder ownership</span>
                  <span className="font-semibold text-slate-900">{app.applicationType.displayName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Payment reference</span>
                  <span className="font-mono text-slate-900">
                    {app.fundingSource.bank.code} · {app.fundingSource.upiId || '••••3318'}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Holder mobile</span>
                  <span className="font-mono text-slate-900">
                    {formatMobile(app.dematAccount.mobileNumber, 'Not stored')}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Application type</span>
                  <span className="font-semibold text-slate-900">{app.applicationType.displayName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">PAN</span>
                  <span className="font-mono text-slate-900">
                    {formatPan(app.dematAccount.panNumber, 'Not stored')}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Sale recorded</span>
                  <span className="font-semibold text-slate-900">08 Oct 2026</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Complete Financial Breakdown */}
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-3 sm:space-y-4">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                Complete financial breakdown
              </h3>

              {/* Mobile Compact Breakdown List */}
              <div className="md:hidden divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-xs">
                {[
                  {
                    stage: 'Applied capital',
                    sub: `${app.lotsApplied} lot × ${app.ipo.lotSize} shares × ₹${app.ipo.maxPrice}`,
                    amount: formatINR(appliedAmount, { showDecimals: true }),
                  },
                  {
                    stage: 'Actual funded',
                    sub: 'Original investor contribution',
                    amount: formatINR(actualFunded, { showDecimals: true }),
                  },
                  {
                    stage: 'Allotted investment',
                    sub: `${app.sharesAllotted} allotted shares × ₹${app.ipo.maxPrice}`,
                    amount: formatINR(allottedAmount, { showDecimals: true }),
                    highlight: true,
                  },
                  {
                    stage: 'Refund',
                    sub: 'Fully allotted · Not applicable',
                    amount: '₹0.00',
                  },
                  {
                    stage: 'Gross sale revenue',
                    sub: `${app.sharesAllotted} shares × ₹${salePrice.toFixed(2)}`,
                    amount: formatINR(grossRevenue, { showDecimals: true }),
                  },
                  {
                    stage: 'Gross profit',
                    sub: 'Revenue – allotted investment',
                    amount: formatINR(grossProfit, { showDecimals: true }),
                  },
                  {
                    stage: 'Commission',
                    sub: `${app.commissionRate || 15}% × positive gross profit`,
                    amount: formatINR(commissionRetained, { showDecimals: true }),
                  },
                  {
                    stage: 'Net investor profit',
                    sub: 'Gross profit – commission',
                    amount: formatINR(netProfit, { showDecimals: true }),
                    highlight: true,
                  },
                ].map((item) => (
                  <div
                    key={item.stage}
                    className={`px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                      item.highlight ? 'bg-emerald-50/40' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`font-semibold ${
                          item.highlight ? 'text-emerald-900' : 'text-slate-800'
                        }`}
                      >
                        {item.stage}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{item.sub}</div>
                    </div>
                    <div
                      className={`font-mono shrink-0 ${
                        item.highlight ? 'font-bold text-emerald-800' : 'font-semibold text-slate-900'
                      }`}
                    >
                      {item.amount}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Stage</th>
                      <th className="py-2.5 px-4">Calculation</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-800">Applied capital</td>
                      <td className="py-3 px-4 text-slate-600">
                        {app.lotsApplied} lot × {app.ipo.lotSize} shares × ₹{app.ipo.maxPrice}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900">
                        {formatINR(appliedAmount, { showDecimals: true })}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-800">Actual funded</td>
                      <td className="py-3 px-4 text-slate-600">Original investor contribution</td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900">
                        {formatINR(actualFunded, { showDecimals: true })}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-emerald-800">Allotted investment</td>
                      <td className="py-3 px-4 text-slate-600">
                        {app.sharesAllotted} allotted shares × ₹{app.ipo.maxPrice}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-800">
                        {formatINR(allottedAmount, { showDecimals: true })}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-800">Refund</td>
                      <td className="py-3 px-4 text-slate-500">Fully allotted · Not applicable</td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500">₹0.00</td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-800">Gross sale revenue</td>
                      <td className="py-3 px-4 text-slate-600">
                        {app.sharesAllotted} shares × ₹{salePrice.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900 font-semibold">
                        {formatINR(grossRevenue, { showDecimals: true })}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-800">Gross profit</td>
                      <td className="py-3 px-4 text-slate-600">Revenue – allotted investment</td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900">
                        {formatINR(grossProfit, { showDecimals: true })}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-800">Commission</td>
                      <td className="py-3 px-4 text-slate-600">
                        {app.commissionRate || 15}% × positive gross profit
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700">
                        {formatINR(commissionRetained, { showDecimals: true })}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50 bg-emerald-50/30">
                      <td className="py-3 px-4 font-bold text-emerald-900">Net investor profit</td>
                      <td className="py-3 px-4 text-slate-600">Gross profit – commission</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-800">
                        {formatINR(netProfit, { showDecimals: true })}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-2 text-xs">
                <span className="text-slate-600">Net ROI on allotted investment</span>
                <span className="font-bold text-emerald-800 text-sm">{netRoi.toFixed(2)}%</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Settlement Review & Exceptions */}
        <div className="lg:col-span-4 space-y-6">
          {/* Settlement Review Card */}
          <Card className="bg-[#f0f9f5] border-emerald-200">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Settlement review</h3>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Capital return</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatINR(allottedAmount, { showDecimals: true })}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Net investor profit</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatINR(netProfit, { showDecimals: true })}
                  </span>
                </div>
              </div>

              <div className="border-t border-emerald-200/50 pt-3">
                <div className="text-xs text-slate-500">
                  Total due to {app.dematAccount.holderName}
                </div>
                <div className="text-3xl font-bold text-emerald-800 font-mono mt-1">
                  {formatINR(totalDueToInvestor, { showDecimals: true })}
                </div>
              </div>

              <div className="border-t border-emerald-200/50 pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Commission retained</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatINR(commissionRetained, { showDecimals: true })}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Revenue reconciled</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatINR(grossRevenue, { showDecimals: true })}
                  </span>
                </div>
              </div>

              {!isAlreadySettled && (
                <div className="border-t border-emerald-200/50 pt-3 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      id="settleCheck"
                      checked={isConfirmed}
                      onChange={(e) => setIsConfirmed(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-[#0e4b3e] focus:ring-[#0e4b3e] w-4 h-4 cursor-pointer"
                    />
                    <label htmlFor="settleCheck" className="text-xs text-slate-700 cursor-pointer">
                      I confirm capital and net profit have been settled with this investor.
                    </label>
                  </div>

                  <Button
                    type="button"
                    variant="primary"
                    disabled={!isConfirmed || isSubmitting}
                    isLoading={isSubmitting}
                    onClick={handleSubmit}
                    className="w-full"
                  >
                    Mark as Settled
                  </Button>
                </div>
              )}

              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                This updates the record from Pending to Settled. It does not send money or make a bank transfer.
              </p>
            </CardContent>
          </Card>

          {/* When Settlement Is Not Required Card */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">When settlement is not required</h3>

              <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-sky-900">
                  <Info className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Normal applications</span>
                </div>
                <div className="text-sky-800 leading-relaxed">
                  Rajesh Kumar's APP-SS-101 is Normal: settlement is Not required.
                </div>
              </div>

              <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-sky-900">
                  <Info className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Not allotted</span>
                </div>
                <div className="text-sky-800 leading-relaxed">
                  Third-party bids with zero allotted shares are Not required; complete any pending refund instead.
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
            Confirmation example — settlement completed
          </div>
          <div className="text-emerald-800 leading-relaxed">
            APP-SS-103 · {formatINR(totalDueToInvestor, { showDecimals: true })} settled with Amit Mehta. Status: Settled. {formatINR(commissionRetained, { showDecimals: true })} commission retained; the sale and allotment records remain unchanged.
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettlementPage;
