import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Layers, Info, CheckCircle2, AlertTriangle, AlertCircle, ArrowLeft } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { ApplicationTypeCode, ApplicationCategoryCode } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { formatINR } from '@/utils/formatters';

interface BulkRowState {
  dematAccountId: number;
  isSelected: boolean;
  category: ApplicationCategoryCode;
  lots: number;
  commission: number;
  identifier: string;
}

export const BulkApplicationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { ipos, dematAccounts, fundingSources, applications, createBulkApplications } = useData();

  // Active open IPO
  const [selectedIpoId, setSelectedIpoId] = useState<number>(1);
  const activeIpo = ipos.find((i) => i.id === selectedIpoId) || ipos[0];

  // Common defaults
  const [fundingSourceId, setFundingSourceId] = useState<number>(1);
  const [appType, setAppType] = useState<ApplicationTypeCode>('NORMAL');
  const [defaultCategory, setDefaultCategory] = useState<ApplicationCategoryCode>('RETAIL');
  const [defaultLots, setDefaultLots] = useState<number>(1);
  const [defaultCommission, setDefaultCommission] = useState<number>(10);

  // Row overrides
  const [rows, setRows] = useState<Record<number, BulkRowState>>({
    1: { dematAccountId: 1, isSelected: true, category: 'RETAIL', lots: 1, commission: 10, identifier: 'NE-B01' },
    2: { dematAccountId: 2, isSelected: true, category: 'RETAIL', lots: 2, commission: 15, identifier: 'NE-B02' },
    4: { dematAccountId: 4, isSelected: true, category: 'RETAIL', lots: 1, commission: 10, identifier: 'NE-B03' },
    5: { dematAccountId: 5, isSelected: false, category: 'RETAIL', lots: 1, commission: 10, identifier: '' },
  });

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const lotSize = activeIpo.lotSize || 100;
  const capPrice = activeIpo.maxPrice || 150;

  // Check which accounts already have bids for this IPO
  const existingBidsAccountIds = new Set(
    applications.filter((a) => a.ipoId === activeIpo.id).map((a) => a.dematAccountId)
  );

  const handleToggleRow = (accId: number) => {
    setRows((prev) => ({
      ...prev,
      [accId]: {
        ...(prev[accId] || {
          dematAccountId: accId,
          isSelected: false,
          category: defaultCategory,
          lots: defaultLots,
          commission: defaultCommission,
          identifier: '',
        }),
        isSelected: !prev[accId]?.isSelected,
      },
    }));
  };

  const handleUpdateRow = (accId: number, field: keyof BulkRowState, value: any) => {
    setRows((prev) => ({
      ...prev,
      [accId]: {
        ...(prev[accId] || {
          dematAccountId: accId,
          isSelected: true,
          category: defaultCategory,
          lots: defaultLots,
          commission: defaultCommission,
          identifier: '',
        }),
        [field]: value,
      },
    }));
  };

  // Selected items calculation
  const selectedRows = Object.values(rows).filter((r) => r.isSelected);
  const totalSelectedCount = selectedRows.length;
  const totalShares = selectedRows.reduce((acc, r) => acc + (r.lots || 1) * lotSize, 0);
  const totalAmount = totalShares * capPrice;

  const handleSubmit = async () => {
    if (totalSelectedCount === 0 || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    const payload = {
      ipoId: activeIpo.id,
      fundingSourceId,
      applicationTypeCode: appType,
      defaultCategoryCode: defaultCategory,
      defaultLotsApplied: defaultLots,
      defaultCommissionRate: defaultCommission,
      applications: selectedRows.map((r) => ({
        dematAccountId: r.dematAccountId,
        lotsApplied: r.lots,
        categoryCode: r.category,
        commissionRate: r.commission,
        identifierType: r.identifier ? 'Application number' : undefined,
        identifierValue: r.identifier || undefined,
      })),
    };

    const res = await createBulkApplications(payload);
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Failed to submit batch');
    } else {
      setSuccessMsg(
        `Batch NE-BATCH-026 · ${totalSelectedCount} applications created · ${totalShares} shares · ${formatINR(
          totalAmount
        )} funded · All start Pending.`
      );
      setTimeout(() => {
        navigate('/applications');
      }, 1500);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Breadcrumb & Header */}
      <div>
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
          <Link to="/applications" className="hover:text-slate-800 transition-colors">
            Applications
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-medium">Bulk applications</span>
        </div>
        <PageHeader
          title="Create bulk applications"
          description="Set common bid defaults, select unique holders and review all row-level overrides."
        />
      </div>

      {successMsg && (
        <Alert variant="success" title="Batch confirmed">
          {successMsg}
        </Alert>
      )}

      {errorMsg && (
        <Alert variant="error" title="Batch submission error">
          {errorMsg}
        </Alert>
      )}

      {/* Card 1: Common Bid Defaults */}
      <Card>
        <CardHeader
          title="Common bid defaults"
          subtitle="Set values that apply to all rows by default. You can override individual rows below."
        />
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Select
              label="IPO *"
              value={selectedIpoId.toString()}
              onChange={(e) => setSelectedIpoId(Number(e.target.value))}
              options={ipos
                .filter((i) => i.status.code === 'OPEN' || i.id === selectedIpoId)
                .map((i) => ({
                  value: i.id.toString(),
                  label: `${i.companyName} · Open`,
                }))}
              helperText={`₹${capPrice} cap · ${lotSize} shares per lot`}
            />

            <Select
              label="Funding source *"
              value={fundingSourceId.toString()}
              onChange={(e) => setFundingSourceId(Number(e.target.value))}
              options={fundingSources.map((f) => ({
                value: f.id.toString(),
                label: f.displayLabel,
              }))}
            />

            <Select
              label="Application type *"
              value={appType}
              onChange={(e) => setAppType(e.target.value as any)}
              options={[
                { value: 'NORMAL', label: 'Normal' },
                { value: 'THIRD_PARTY', label: 'Third party' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Select
              label="Default category"
              value={defaultCategory}
              onChange={(e) => setDefaultCategory(e.target.value as any)}
              options={[
                { value: 'RETAIL', label: 'Retail' },
                { value: 'SHNI', label: 'sHNI' },
                { value: 'BHNI', label: 'bHNI' },
                { value: 'SHAREHOLDER', label: 'Shareholder' },
              ]}
            />

            <Input
              label="Default lots"
              type="number"
              min={1}
              value={defaultLots}
              onChange={(e) => setDefaultLots(Math.max(1, parseInt(e.target.value) || 1))}
              helperText="Whole numbers only"
            />

            <Input
              label="Default commission %"
              type="number"
              min={0}
              max={100}
              value={defaultCommission}
              onChange={(e) => setDefaultCommission(Number(e.target.value))}
              helperText="Range 0–100"
            />
          </div>
        </CardContent>
      </Card>

      {/* Card 2: Select Holders and Override Defaults */}
      <Card>
        <CardHeader
          title="Select holders and override defaults"
          subtitle={`${totalSelectedCount} unique accounts selected · Per-row settings override common defaults`}
        />
        <CardContent className="space-y-4">
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Select / holder</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 w-20">Lots</th>
                  <th className="py-3 px-4 w-24">Commission</th>
                  <th className="py-3 px-4">Identifier override</th>
                  <th className="py-3 px-4">Shares</th>
                  <th className="py-3 px-4 text-right">Bid / funded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {dematAccounts.map((holder) => {
                  const hasExistingBid = existingBidsAccountIds.has(holder.id);
                  const isThirdPartyHolder = holder.holderType.code === 'THIRD_PARTY';
                  const isTypeMismatch = appType === 'NORMAL' && isThirdPartyHolder;
                  const isUnavailable = hasExistingBid || isTypeMismatch;

                  const rowState = rows[holder.id] || {
                    dematAccountId: holder.id,
                    isSelected: false,
                    category: defaultCategory,
                    lots: defaultLots,
                    commission: defaultCommission,
                    identifier: '',
                  };

                  const rowShares = (rowState.lots || 1) * lotSize;
                  const rowAmount = rowShares * capPrice;

                  return (
                    <tr
                      key={holder.id}
                      className={`hover:bg-slate-50/60 transition-colors ${
                        isUnavailable ? 'bg-slate-50/40 opacity-75' : ''
                      }`}
                    >
                      {/* Checkbox & Holder */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            disabled={isUnavailable}
                            checked={!isUnavailable && rowState.isSelected}
                            onChange={() => handleToggleRow(holder.id)}
                            className="rounded border-slate-300 text-[#0e4b3e] focus:ring-[#0e4b3e] w-4 h-4 cursor-pointer disabled:cursor-not-allowed"
                          />
                          <div>
                            <div className="font-semibold text-slate-900">
                              {isUnavailable ? `Unavailable · ${holder.holderName}` : holder.holderName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {holder.holderType.displayName}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-4">
                        {isUnavailable ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <select
                            value={rowState.category}
                            disabled={!rowState.isSelected}
                            onChange={(e) => handleUpdateRow(holder.id, 'category', e.target.value)}
                            className="text-xs py-1 px-2 border border-slate-200 rounded bg-white text-slate-800 disabled:bg-slate-100"
                          >
                            <option value="RETAIL">Retail</option>
                            <option value="SHNI">sHNI</option>
                            <option value="BHNI">bHNI</option>
                            <option value="SHAREHOLDER">Shareholder</option>
                          </select>
                        )}
                      </td>

                      {/* Lots */}
                      <td className="py-3 px-4">
                        {isUnavailable ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <input
                            type="number"
                            min={1}
                            value={rowState.lots}
                            disabled={!rowState.isSelected}
                            onChange={(e) => handleUpdateRow(holder.id, 'lots', parseInt(e.target.value) || 1)}
                            className="w-16 text-xs py-1 px-2 border border-slate-200 rounded bg-white text-slate-800 disabled:bg-slate-100"
                          />
                        )}
                      </td>

                      {/* Commission */}
                      <td className="py-3 px-4">
                        {isUnavailable ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={rowState.commission}
                              disabled={!rowState.isSelected}
                              onChange={(e) => handleUpdateRow(holder.id, 'commission', parseInt(e.target.value) || 0)}
                              className="w-14 text-xs py-1 px-2 border border-slate-200 rounded bg-white text-slate-800 disabled:bg-slate-100"
                            />
                            <span className="text-slate-400">%</span>
                          </div>
                        )}
                      </td>

                      {/* Identifier Override */}
                      <td className="py-3 px-4">
                        {hasExistingBid ? (
                          <span className="text-amber-700 font-mono text-[11px]">
                            Already has APP-NE-201
                          </span>
                        ) : isTypeMismatch ? (
                          <span className="text-slate-500 italic text-[11px]">
                            Third-party holder; switch type
                          </span>
                        ) : (
                          <input
                            type="text"
                            placeholder="Optional identifier"
                            value={rowState.identifier}
                            disabled={!rowState.isSelected}
                            onChange={(e) => handleUpdateRow(holder.id, 'identifier', e.target.value)}
                            className="w-full max-w-[180px] text-xs py-1 px-2 border border-slate-200 rounded bg-white text-slate-800 disabled:bg-slate-100 font-mono"
                          />
                        )}
                      </td>

                      {/* Shares */}
                      <td className="py-3 px-4 font-medium text-slate-700">
                        {isUnavailable ? (
                          <span className="text-slate-400">—</span>
                        ) : rowState.isSelected ? (
                          rowShares
                        ) : (
                          <span className="text-slate-400">{rowShares}</span>
                        )}
                      </td>

                      {/* Bid / Funded */}
                      <td className="py-3 px-4 text-right font-medium text-slate-900">
                        {hasExistingBid ? (
                          <span className="text-rose-600 font-normal">Duplicate blocked</span>
                        ) : isTypeMismatch ? (
                          <span className="text-slate-500 font-normal">Type mismatch</span>
                        ) : rowState.isSelected ? (
                          `${formatINR(rowAmount)} / ${formatINR(rowAmount)}`
                        ) : (
                          <span className="text-slate-400">Not selected</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed pt-1">
            Each selected holder appears once. Integer lots, category limits and duplicate-IPO checks apply independently to every row.
          </p>
        </CardContent>
      </Card>

      {/* Bottom 2-Column: Batch Review & Submission Guarantees */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Batch Review Card */}
        <div className="lg:col-span-8">
          <Card className="bg-[#f0f9f5] border-emerald-200">
            <CardContent className="p-6 space-y-5">
              <h3 className="text-base font-semibold text-slate-900">Batch review</h3>

              <div className="grid grid-cols-3 gap-4 pb-3 border-b border-emerald-200/50">
                <div>
                  <div className="text-xs text-slate-500 font-medium">Applications</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{totalSelectedCount}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 font-medium">Total shares</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{totalShares}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 font-medium">Total bid / funded</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{formatINR(totalAmount)}</div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">New application status</span>
                  <span className="font-semibold text-sky-800">Pending</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Refund / settlement</span>
                  <span className="text-slate-500">Not applicable / Not required</span>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <Button
                  variant="primary"
                  disabled={totalSelectedCount === 0 || isSubmitting}
                  isLoading={isSubmitting}
                  onClick={handleSubmit}
                  className="min-w-[170px]"
                >
                  Confirm {totalSelectedCount} applications
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => navigate('/applications')}
                >
                  Back to selection
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Submission Guarantees Card */}
        <div className="lg:col-span-4">
          <Card>
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Submission guarantees</h3>

              <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 flex items-start gap-2.5 text-sky-950 text-xs">
                <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-semibold text-sky-900">All or nothing</div>
                  <div className="text-sky-800 leading-relaxed">
                    The whole batch is validated before creation. If any selected row fails, no applications are created.
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                Only open IPOs accept new bids. A holder with an existing IPO application cannot be selected.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Illustrative Success Confirmation Example Alert */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-start gap-3 text-emerald-950">
        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="text-xs space-y-0.5">
          <div className="font-semibold text-emerald-900">
            Success confirmation example — 3 applications created
          </div>
          <div className="text-emerald-800 leading-relaxed">
            Batch NE-BATCH-026 · Rajesh Kumar, Pooja Sharma and Neha Kumar · 400 shares · ₹60,000 funded · All start Pending. This is the state after confirming the reviewed batch.
          </div>
        </div>
      </div>
    </div>
  );
};

export default BulkApplicationsPage;
