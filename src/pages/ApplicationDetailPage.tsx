import React from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { AlertTriangle, Info, ArrowLeft } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { usePrivacy } from '@/context/PrivacyContext';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import CopyPanButton from '@/components/ui/CopyPanButton';
import { formatINR } from '@/utils/formatters';

export const ApplicationDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { applications } = useData();
  const { formatPan, formatMobile } = usePrivacy();

  const appId = Number(id);
  // Default to APP-SS-103 (id: 3) if not found or matched
  const app = applications.find((a) => a.id === appId) || applications.find((a) => a.id === 3) || applications[0];

  if (!app) {
    return (
      <div className="p-8 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">Application Not Found</h2>
        <Button variant="secondary" onClick={() => navigate('/applications')}>
          Back to Applications
        </Button>
      </div>
    );
  }

  const isAllotted = app.status.code === 'ALLOTTED';
  const isPartiallyAllotted = app.status.code === 'PARTIALLY_ALLOTTED';
  const isPending = app.status.code === 'PENDING';
  const isThirdParty = app.applicationType.code === 'THIRD_PARTY';

  const formattedDate = app.createdAt
    ? new Date(app.createdAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '02 Oct 2026';

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-8 sm:pb-12">
      {/* Breadcrumb & Navigation */}
      <div>
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <Link to="/applications" className="hover:text-slate-800 transition-colors font-medium">
            Applications
          </Link>
          <span>/</span>
          <span className="text-slate-600">{app.ipo.companyName}</span>
          <span>/</span>
          <span className="text-slate-900 font-medium">{app.referenceNumber}</span>
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight leading-snug">
                {app.ipo.companyName} · {app.dematAccount.holderName}
              </h1>
              <Badge
                variant={
                  isAllotted ? 'green' : isPartiallyAllotted ? 'amber' : isPending ? 'blue' : 'slate'
                }
                size="sm"
              >
                {app.status.displayName}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 sm:mt-1">
              {app.referenceNumber} · {app.applicationType.displayName} · Created {formattedDate}, 11:20 IST
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/applications')}
            className="flex items-center gap-1.5 shadow-2xs font-semibold px-2.5 sm:px-3 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Applications</span>
            <span className="sm:hidden">Back</span>
          </Button>
        </div>
      </div>

      {/* Card 1: Application Lifecycle Tracker */}
      <Card>
        <CardContent className="p-4 sm:p-6 md:p-8 space-y-3 sm:space-y-4">
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">Application lifecycle</h3>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 sm:gap-3">
            {/* Step 1: Bid Created */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 sm:p-3.5 space-y-1">
              <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                Complete
              </span>
              <div className="text-xs font-bold text-slate-900 pt-1">Bid created</div>
              <div className="text-[11px] text-slate-500">02 Oct · 11:20</div>
            </div>

            {/* Step 2: Allotment Recorded */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 sm:p-3.5 space-y-1">
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                  isAllotted || isPartiallyAllotted
                    ? 'text-emerald-800 bg-emerald-100'
                    : 'text-slate-600 bg-slate-200'
                }`}
              >
                {isAllotted || isPartiallyAllotted ? 'Complete' : 'Pending'}
              </span>
              <div className="text-xs font-bold text-slate-900 pt-1">Allotment recorded</div>
              <div className="text-[11px] text-slate-500">
                {isAllotted ? `${app.sharesAllotted} shares` : isPending ? 'Awaiting registrar' : '0 shares'}
              </div>
            </div>

            {/* Step 3: Listing */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 sm:p-3.5 space-y-1">
              <span className="text-[10px] font-semibold text-slate-700 bg-slate-200 px-2 py-0.5 rounded">
                Upcoming
              </span>
              <div className="text-xs font-bold text-slate-900 pt-1">Listing</div>
              <div className="text-[11px] text-slate-500">08 Oct 2026</div>
            </div>

            {/* Step 4: Share Sale */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 sm:p-3.5 space-y-1">
              <span className="text-[10px] font-semibold text-slate-700 bg-slate-200 px-2 py-0.5 rounded">
                {app.salePrice ? 'Complete' : 'Locked'}
              </span>
              <div className="text-xs font-bold text-slate-900 pt-1">Share sale</div>
              <div className="text-[11px] text-slate-500">
                {app.salePrice ? `₹${app.salePrice} / share` : 'Locked until listing'}
              </div>
            </div>

            {/* Step 5: Settlement */}
            <div className="col-span-2 md:col-span-1 bg-slate-50 border border-slate-200 rounded-lg p-3 sm:p-3.5 space-y-1">
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                  app.settlementStatus.code === 'SETTLED'
                    ? 'text-emerald-800 bg-emerald-100'
                    : app.settlementStatus.code === 'PENDING'
                    ? 'text-amber-800 bg-amber-100'
                    : 'text-slate-600 bg-slate-200'
                }`}
              >
                {app.settlementStatus.displayName}
              </span>
              <div className="text-xs font-bold text-slate-900 pt-1">Settlement</div>
              <div className="text-[11px] text-slate-500">
                {isThirdParty ? 'After sale' : 'Not required'}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column: Linked Bid Details & Financial Record */}
        <div className="lg:col-span-8 space-y-4 sm:space-y-6">
          {/* Card 2: Linked Bid Details */}
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-3 sm:space-y-4">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">Linked bid details</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">IPO / symbol</span>
                  <span className="font-semibold text-slate-900">
                    {app.ipo.companyName} / {app.ipo.symbol}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Funding investor</span>
                  <span className="font-semibold text-slate-900">{app.fundingSource.investorName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Demat holder</span>
                  <span className="font-semibold text-slate-900">{app.dematAccount.holderName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Bank / method</span>
                  <span className="font-semibold text-slate-900">
                    {app.fundingSource.bank.code} / {app.fundingSource.fundingMethod.displayName}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Ownership</span>
                  <span className="font-semibold text-slate-900">{app.applicationType.displayName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Payment reference</span>
                  <span className="font-semibold text-slate-900 font-mono">
                    {app.fundingSource.upiId || `••••${app.fundingSource.accountLastFour || '3318'}`}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">PAN</span>
                  <CopyPanButton
                    rawPan={app.panNumber || app.dematAccount?.panNumber}
                    displayPan={formatPan(app.panNumber || app.dematAccount?.panNumber, 'Not stored')}
                    showCopiedLabel
                    className="text-slate-900 font-medium"
                  />
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Category</span>
                  <span className="font-semibold text-slate-900">{app.category.displayName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Holder mobile</span>
                  <span className="font-mono text-slate-900">
                    {formatMobile(app.dematAccount.mobileNumber, 'Not stored')}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Registrar identifier</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {app.identifierValue || 'SSR2026-103'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Bid and Financial Record Table */}
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-3 sm:space-y-4">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">Bid and financial record</h3>

              {/* Mobile Compact Grouped Summary */}
              <div className="md:hidden divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-xs">
                <div className="px-3.5 py-2.5 space-y-1">
                  <div className="font-semibold text-slate-700">Bid Calculation</div>
                  <div className="text-slate-900 font-medium">
                    {app.lotsApplied} lot × {app.ipo.lotSize} shares · ₹{app.ipo.maxPrice} cap price
                  </div>
                  <div className="text-slate-600">
                    {formatINR(app.appliedAmount)} applied · {formatINR(app.actualFundedAmount)} funded
                  </div>
                </div>
                <div className="px-3.5 py-2.5 space-y-1">
                  <div className="font-semibold text-slate-700">Allotment &amp; Refund</div>
                  <div className="text-emerald-800 font-semibold">
                    {app.sharesAllotted} / {app.sharesApplied} shares · {formatINR(app.allottedAmount)} allotted
                  </div>
                  <div className="text-slate-600">
                    Refund: {app.refundAmount > 0 ? formatINR(app.refundAmount) : '₹0 due'}
                  </div>
                </div>
                <div className="px-3.5 py-2.5 space-y-1">
                  <div className="font-semibold text-slate-700">Sale &amp; Return</div>
                  <div className="text-slate-800">
                    {app.salePrice ? `${formatINR(app.salePrice)} / share` : 'Not recorded'}
                    {app.grossRevenue ? ` · ${formatINR(app.grossRevenue)}` : ''}
                  </div>
                  <div className="text-slate-600">
                    {app.netProfit ? `Net profit ${formatINR(app.netProfit)}` : 'Gross / net profit —'} ·{' '}
                    {app.commissionRate > 0 ? `${app.commissionRate}% comm.` : 'No commission'}
                  </div>
                </div>
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Bid calculation</th>
                      <th className="py-2.5 px-4">Allotment</th>
                      <th className="py-2.5 px-4">Refund</th>
                      <th className="py-2.5 px-4">Sale / return</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-medium text-slate-800">
                        {app.lotsApplied} lot × {app.ipo.lotSize} shares
                      </td>
                      <td className="py-3 px-4 text-slate-800">
                        {app.sharesAllotted} / {app.sharesApplied} shares
                      </td>
                      <td className="py-3 px-4 text-slate-800">
                        {app.refundAmount > 0 ? formatINR(app.refundAmount) : '₹0 due'}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {app.salePrice ? `${formatINR(app.salePrice)} / share` : 'Not recorded'}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 text-slate-800">
                        ₹{app.ipo.maxPrice} cap price
                      </td>
                      <td className="py-3 px-4 font-semibold text-emerald-800">
                        {formatINR(app.allottedAmount)} allotted
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {app.refundAmount > 0 ? 'Pending unblock' : 'Not applicable'}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {app.grossRevenue ? formatINR(app.grossRevenue) : 'Revenue —'}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 text-slate-800">
                        {formatINR(app.appliedAmount)} applied
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        Allotted · 05 Oct
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {app.refundAmount > 0 ? 'Bank processing' : 'No refund required'}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {app.netProfit ? `Net profit ${formatINR(app.netProfit)}` : 'Gross / net profit —'}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 text-slate-800">
                        {formatINR(app.actualFundedAmount)} actual funded
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {app.ipo.registrar ? app.ipo.registrar.split(' ')[0] : 'Official'} registrar
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        Capital fully allotted
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {app.commissionRate > 0
                          ? `${app.commissionRate}% positive-profit commission`
                          : 'No commission (Normal)'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Card 4: Activity Trail */}
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-3 sm:space-y-4">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">Activity trail</h3>

              <div className="space-y-3 text-xs">
                <div className="flex items-start justify-between py-2 border-b border-slate-100">
                  <div className="text-slate-500">05 Oct 2026 · 18:40 IST</div>
                  <div className="font-semibold text-slate-900">Allotment recorded</div>
                </div>
                <div className="flex items-start justify-between py-2 border-b border-slate-100">
                  <div className="text-slate-500">05 Oct 2026 · 18:36 IST</div>
                  <div className="font-semibold text-slate-900">Registrar verified</div>
                </div>
                <div className="flex items-start justify-between py-2 border-b border-slate-100">
                  <div className="text-slate-500">02 Oct 2026 · 11:20 IST</div>
                  <div className="font-semibold text-slate-900">Application created</div>
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed pt-1">
                Registrar lookup used application identifier {app.identifierValue || 'SSR2026-103'}. No third-party PAN was saved.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Actions & Batch Allotment */}
        <div className="lg:col-span-4 space-y-4 sm:space-y-6">
          {/* Card 5: Available Actions */}
          <Card>
            <CardContent className="p-4 sm:p-6 space-y-3.5 sm:space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Available actions</h3>

              <div className="space-y-2">
                <Button
                  variant="secondary"
                  className="w-full text-xs"
                  onClick={() => navigate(`/applications/allotment?ipo=${app.ipoId}`)}
                >
                  Check registrar result
                </Button>

                <Button
                  variant="secondary"
                  disabled
                  className="w-full text-xs bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed opacity-75"
                >
                  {isAllotted ? 'Allotment recorded' : 'Record allotment'}
                </Button>

                <Button
                  variant="secondary"
                  disabled={app.refundAmount === 0}
                  className="w-full text-xs bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed opacity-75"
                >
                  {app.refundAmount > 0 ? 'Record refund' : 'No refund due'}
                </Button>

                <Button
                  variant="secondary"
                  onClick={() => navigate(`/applications/${app.id}/sale`)}
                  className="w-full text-xs"
                >
                  Record sale · from 08 Oct
                </Button>

                <Button
                  variant="secondary"
                  onClick={() => navigate(`/applications/${app.id}/settlement`)}
                  className="w-full text-xs"
                >
                  Settle · after sale
                </Button>
              </div>

              <div className="border-t border-slate-100 pt-3 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    disabled={!isPending}
                    className="w-full text-xs bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed opacity-75"
                  >
                    Edit bid
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={!isPending}
                    className="w-full text-xs bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed opacity-75"
                  >
                    Cancel bid
                  </Button>
                </div>

                {!isPending && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2.5 text-amber-950 text-xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="font-semibold text-amber-900">Bid changes locked</div>
                      <div className="text-amber-800 leading-relaxed">
                        Only Pending applications can be edited or cancelled. This application is {app.status.displayName}.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Card 6: Batch Allotment */}
          <Card>
            <CardContent className="p-4 sm:p-6 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Batch allotment</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Record outcomes for multiple applications in one IPO-scoped workspace.
              </p>
              <Button
                variant="secondary"
                className="w-full text-xs"
                onClick={() => navigate('/applications/allotment')}
              >
                Open batch recording
              </Button>
            </CardContent>
          </Card>

          {/* Pending Only Example Notice */}
          <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 flex items-start gap-2.5 text-sky-950 text-xs">
            <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-semibold text-sky-900">Pending-only example</div>
              <div className="text-sky-800 leading-relaxed">
                APP-NE-201 remains Pending: edit and cancel are available there. Allotment actions become available after declaration.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ApplicationDetailPage;
