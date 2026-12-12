import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { AlertTriangle, AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { ApplicationStatusCode } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { formatINR } from '@/utils/formatters';
import { usePrivacy } from '@/context/PrivacyContext';

export const VerifyAllotmentPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { ipos, applications, recordAllotment, batchRecordAllotment } = useData();
  const { formatPan } = usePrivacy();

  // Selected IPO
  const initialIpoId = Number(searchParams.get('ipo')) || 4; // default to SS Retail (id: 4)
  const [selectedIpoId, setSelectedIpoId] = useState<number>(initialIpoId);
  const activeIpo = ipos.find((i) => i.id === selectedIpoId) || ipos.find((i) => i.id === 4) || ipos[0];

  // Applications for this IPO
  const ipoApps = applications.filter((a) => a.ipoId === activeIpo.id);

  // Selected application for individual verification / manual recording
  const [selectedAppId, setSelectedAppId] = useState<number>(ipoApps[1]?.id || ipoApps[0]?.id || 2);
  const activeApp = ipoApps.find((a) => a.id === selectedAppId) || ipoApps[0] || applications[1];

  // Lookup Form
  const [lookupMode, setLookupMode] = useState<'PAN' | 'IDENTIFIER'>('PAN');
  const [lookupIdentValue, setLookupIdentValue] = useState('SSR2026-102');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [hasLookupResult, setHasLookupResult] = useState(true);

  // Manual Allotment Recording Form
  const [manualOutcome, setManualOutcome] = useState<ApplicationStatusCode>('PARTIALLY_ALLOTTED');
  const [allottedShares, setAllottedShares] = useState<number>(100);
  const [sourceReference, setSourceReference] = useState('KFintech - SSR2026-102');
  const [recordDate, setRecordDate] = useState('05 Oct 2026 · 18:40 IST');
  const [isSubmittingManual, setIsSubmittingManual] = useState(false);
  const [manualSuccessMsg, setManualSuccessMsg] = useState<string | null>(null);

  // Batch Form State
  const [batchOutcomes, setBatchOutcomes] = useState<Record<number, { status: ApplicationStatusCode; shares: number }>>({
    1: { status: 'ALLOTTED', shares: 100 },
    2: { status: 'PARTIALLY_ALLOTTED', shares: 100 },
    3: { status: 'ALLOTTED', shares: 100 },
  });
  const [isSubmittingBatch, setIsSubmittingBatch] = useState(false);
  const [batchSuccessMsg, setBatchSuccessMsg] = useState<string | null>(null);

  // Computed metrics for active manual recording
  const appliedShares = activeApp?.sharesApplied || 200;
  const appliedAmount = activeApp?.appliedAmount || 30000;
  const capPrice = activeIpo.maxPrice || 150;
  const effectiveAllottedShares =
    manualOutcome === 'ALLOTTED'
      ? appliedShares
      : manualOutcome === 'NOT_ALLOTTED'
      ? 0
      : allottedShares;
  const allottedCapital = effectiveAllottedShares * capPrice;
  const refundDue = Math.max(0, appliedAmount - allottedCapital);

  // Batch totals
  const batchAppList = ipoApps.length > 0 ? ipoApps : applications.slice(0, 3);
  const totalBatchAppliedShares = batchAppList.reduce((acc, a) => acc + a.sharesApplied, 0);
  const totalBatchAppliedAmount = batchAppList.reduce((acc, a) => acc + a.appliedAmount, 0);
  const totalBatchAllottedShares = batchAppList.reduce((acc, a) => {
    const outcome = batchOutcomes[a.id] || { status: a.status.code, shares: a.sharesAllotted || 0 };
    return acc + (outcome.status === 'ALLOTTED' ? a.sharesApplied : outcome.status === 'NOT_ALLOTTED' ? 0 : outcome.shares);
  }, 0);
  const totalBatchAllottedAmount = totalBatchAllottedShares * capPrice;
  const totalBatchRefundDue = Math.max(0, totalBatchAppliedAmount - totalBatchAllottedAmount);

  const handleRunLookup = () => {
    setIsLookingUp(true);
    setTimeout(() => {
      setIsLookingUp(false);
      setHasLookupResult(true);
    }, 600);
  };

  const handleRecordManual = async () => {
    if (!activeApp) return;
    setIsSubmittingManual(true);
    const res = await recordAllotment(activeApp.id, manualOutcome, effectiveAllottedShares);
    setIsSubmittingManual(false);

    if (res.success) {
      setManualSuccessMsg(`Allotment successfully recorded for ${activeApp.dematAccount.holderName}: ${effectiveAllottedShares} shares.`);
      setTimeout(() => setManualSuccessMsg(null), 4000);
    }
  };

  const handleBatchConfirm = async () => {
    setIsSubmittingBatch(true);
    const items = batchAppList.map((a) => {
      const outcome = batchOutcomes[a.id] || { status: a.status.code, shares: a.sharesAllotted || 0 };
      return {
        applicationId: a.id,
        statusCode: outcome.status,
        sharesAllotted: outcome.status === 'ALLOTTED' ? a.sharesApplied : outcome.status === 'NOT_ALLOTTED' ? 0 : outcome.shares,
      };
    });

    const res = await batchRecordAllotment(activeIpo.id, items);
    setIsSubmittingBatch(false);

    if (res.success) {
      setBatchSuccessMsg(`Confirmed batch record for ${batchAppList.length} applications in ${activeIpo.companyName}.`);
      setTimeout(() => setBatchSuccessMsg(null), 4000);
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
          <span className="text-slate-900 font-medium">Allotment workspace</span>
        </div>
        <PageHeader
          title="Verify & record allotment"
          description="Look up registrar results, record a manual outcome or process a batch for one IPO."
          className="flex-row items-start sm:items-center justify-between gap-3"
          actions={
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
          }
        />
      </div>

      {manualSuccessMsg && (
        <Alert variant="success" title="Outcome recorded">
          {manualSuccessMsg}
        </Alert>
      )}

      {batchSuccessMsg && (
        <Alert variant="success" title="Batch outcomes saved">
          {batchSuccessMsg}
        </Alert>
      )}

      {/* Section 1: Registrar Lookup & Successful Registrar Result */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Registrar Lookup Card */}
        <div className="lg:col-span-8">
          <Card>
            <CardHeader
              title="Registrar lookup"
              subtitle="KFintech, MUFG / Link Intime and Bigshare are supported."
            />
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Select
                  label="IPO *"
                  value={selectedIpoId.toString()}
                  onChange={(e) => setSelectedIpoId(Number(e.target.value))}
                  options={ipos.map((i) => ({
                    value: i.id.toString(),
                    label: `${i.companyName} · ${i.isAllotmentDeclared ? 'Declared 05 Oct' : 'Pending declaration'}`,
                  }))}
                />

                <Select
                  label="Selected application"
                  value={selectedAppId.toString()}
                  onChange={(e) => setSelectedAppId(Number(e.target.value))}
                  options={ipoApps.map((a) => ({
                    value: a.id.toString(),
                    label: `${a.referenceNumber} · ${a.dematAccount.holderName}`,
                  }))}
                />
              </div>

              {/* Toggle PAN vs Application Identifier */}
              <div className="w-full sm:w-80 pt-1">
                <SegmentedControl
                  value={lookupMode}
                  onChange={(v) => setLookupMode(v as any)}
                  options={[
                    { value: 'PAN', label: 'PAN lookup' },
                    { value: 'IDENTIFIER', label: 'Application identifier' },
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {lookupMode === 'PAN' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                      PAN
                    </label>
                    <input
                      type="text"
                      disabled
                      value={formatPan(activeApp?.dematAccount.panNumber || 'FGHIJ1234K')}
                      className="w-full text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-mono"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                      Application identifier
                    </label>
                    <input
                      type="text"
                      value={lookupIdentValue}
                      onChange={(e) => setLookupIdentValue(e.target.value)}
                      className="w-full text-sm px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-800 font-mono"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                    Application number
                  </label>
                  <input
                    type="text"
                    disabled
                    value={activeApp?.identifierValue || 'SSR2026-102'}
                    className="w-full text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-mono"
                  />
                </div>
              </div>

              <p className="text-xs text-slate-500">
                Identity used for registrar allotment verification.
              </p>

              <div className="pt-1">
                <Button
                  variant="primary"
                  onClick={handleRunLookup}
                  isLoading={isLookingUp}
                  className="gap-2 w-full sm:w-auto"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Check registrar</span>
                </Button>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                For Third party, enter a transient PAN or application identifier. A lookup never writes PAN to the holder profile.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Right: Successful Registrar Result Card */}
        <div className="lg:col-span-4">
          <Card className="bg-[#f0f9f5] border-emerald-200">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Successful registrar result</h3>

              <div>
                <Badge variant="brand" size="sm">
                  Declared · Partially allotted
                </Badge>
              </div>

              <div className="border-t border-emerald-200/50 pt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Application</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {activeApp?.identifierValue || 'SSR2026-102'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">PAN</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatPan(activeApp?.dematAccount.panNumber || 'FGHIJ1234K')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Allotted shares</span>
                  <span className="font-bold text-slate-900">100 / 200</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Registrar</span>
                  <span className="font-semibold text-slate-900">KFintech</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Source</span>
                  <span className="font-semibold text-slate-900">Registrar lookup</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Checked</span>
                  <span className="font-semibold text-slate-900">06 Oct · 10:35 IST</span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                Confirm and record the returned result; a lookup alone does not update investment records.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Middle Section: Lookup state examples */}
      <Card className="border border-slate-200 bg-slate-50/50">
        <CardContent className="p-6 space-y-3">
          <div>
            <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Lookup state examples
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Distinct states — not alternate results for the successful lookup above
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            {/* Not Declared */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 space-y-1 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Not declared</span>
              </div>
              <div className="text-amber-800 leading-relaxed">
                Nivara Energy: allotment is not declared. Retry after the allotment date.
              </div>
              <div className="text-[11px] text-amber-700 pt-1">
                Recording disabled until declaration.
              </div>
            </div>

            {/* Not Found */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 space-y-1 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Not found</span>
              </div>
              <div className="text-amber-800 leading-relaxed">
                No result matches this PAN / application number. Recheck the identifier.
              </div>
              <div className="text-[11px] text-amber-700 pt-1">
                Not found does not mean Not allotted.
              </div>
            </div>

            {/* Registrar Unavailable */}
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-3.5 space-y-1 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-rose-900">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Registrar unavailable</span>
              </div>
              <div className="text-rose-800 leading-relaxed">
                The registrar could not be reached. Try later or open its official portal.
              </div>
              <div className="text-[11px] text-rose-700 pt-1">
                Loading: Checking registrar... Save stays disabled.
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Section 2: Manual Allotment Recording & Computed Outcome */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left: Manual Recording Form */}
        <div className="lg:col-span-8">
          <Card>
            <CardContent className="p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-5">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-slate-900">Manual allotment recording</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Selected application: {activeApp?.dematAccount.holderName} · {activeApp?.lotsApplied} lots / {appliedShares} shares / {formatINR(appliedAmount)}
                </p>
              </div>

              {/* Segmented outcome buttons */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                {(
                  [
                    { code: 'ALLOTTED', label: 'Allotted' },
                    { code: 'PARTIALLY_ALLOTTED', label: 'Partially allotted' },
                    { code: 'NOT_ALLOTTED', label: 'Not allotted' },
                  ] as const
                ).map((opt) => {
                  const isActive = manualOutcome === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setManualOutcome(opt.code)}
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Allotted shares *"
                  type="number"
                  min={0}
                  max={appliedShares}
                  value={effectiveAllottedShares}
                  disabled={manualOutcome !== 'PARTIALLY_ALLOTTED'}
                  onChange={(e) => setAllottedShares(Number(e.target.value))}
                  helperText={`Whole number · 0–${appliedShares} applied shares`}
                />

                <Input
                  label="Source / reference"
                  value={sourceReference}
                  onChange={(e) => setSourceReference(e.target.value)}
                />
              </div>

              <Input
                label="Declaration / record date"
                value={recordDate}
                onChange={(e) => setRecordDate(e.target.value)}
              />

              <p className="text-xs text-slate-500 leading-relaxed">
                Allotted means all applied shares. Partial means more than zero but less than applied. Not allotted records zero shares.
              </p>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => navigate('/applications')}
                  className="w-full sm:w-auto sm:order-2"
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleRecordManual}
                  isLoading={isSubmittingManual}
                  className="w-full sm:w-auto sm:min-w-[150px] sm:order-1"
                >
                  Record allotment
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Computed Outcome Card */}
        <div className="lg:col-span-4">
          <Card className="bg-[#f0f9f5] border-emerald-200">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Computed outcome</h3>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Applied shares / amount</span>
                  <span className="font-semibold text-slate-900">
                    {appliedShares} / {formatINR(appliedAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Cap price</span>
                  <span className="font-semibold text-slate-900">₹{capPrice}</span>
                </div>
              </div>

              <div className="border-t border-emerald-200/50 pt-3">
                <div className="text-xs text-slate-500">Allotted capital</div>
                <div className="text-2xl font-bold text-emerald-800 mt-0.5">
                  {formatINR(allottedCapital)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {effectiveAllottedShares} shares × ₹{capPrice}
                </div>
              </div>

              <div className="border-t border-emerald-200/50 pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Refund due</span>
                  <span className="font-bold text-slate-900">{formatINR(refundDue)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Refund status</span>
                  <span className="font-semibold text-amber-800">
                    {refundDue > 0 ? 'Pending' : 'None due'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Settlement</span>
                  <span className="text-slate-500">
                    {activeApp?.applicationType.code === 'THIRD_PARTY' ? 'Pending' : 'Not required'}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                Normal application. For Third party, settlement stays Pending when shares are allotted; Not allotted means Not required.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Section 3: Batch record — SS Retail only */}
      <Card>
        <CardHeader
          title={`Batch record — ${activeIpo.companyName} only`}
          subtitle={`Review ${batchAppList.length} application outcomes in one issue. Never mix IPOs in a batch.`}
        />
        <CardContent className="space-y-4">
          {/* Mobile Batch Cards */}
          <div className="md:hidden divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {batchAppList.map((app) => {
              const state = batchOutcomes[app.id] || {
                status: app.status.code,
                shares: app.sharesAllotted || 0,
              };
              const rowAllottedShares =
                state.status === 'ALLOTTED'
                  ? app.sharesApplied
                  : state.status === 'NOT_ALLOTTED'
                  ? 0
                  : state.shares;
              const rowAllottedAmount = rowAllottedShares * capPrice;
              const rowRefundDue = Math.max(0, app.appliedAmount - rowAllottedAmount);

              return (
                <div key={app.id} className="p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 truncate">
                      <span className="font-mono">{app.referenceNumber}</span> ·{' '}
                      {app.dematAccount.holderName}
                    </span>
                    <span className="text-slate-500 shrink-0">{app.sharesApplied} applied</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={state.status}
                      onChange={(e) => {
                        const newStatus = e.target.value as ApplicationStatusCode;
                        setBatchOutcomes((prev) => ({
                          ...prev,
                          [app.id]: {
                            status: newStatus,
                            shares:
                              newStatus === 'ALLOTTED'
                                ? app.sharesApplied
                                : newStatus === 'NOT_ALLOTTED'
                                ? 0
                                : 100,
                          },
                        }));
                      }}
                      className="w-full text-xs py-1.5 px-2 border border-slate-200 rounded-lg bg-white text-slate-800 font-medium"
                    >
                      <option value="ALLOTTED">Allotted</option>
                      <option value="PARTIALLY_ALLOTTED">Partially allotted</option>
                      <option value="NOT_ALLOTTED">Not allotted</option>
                    </select>

                    {state.status === 'PARTIALLY_ALLOTTED' ? (
                      <input
                        type="number"
                        min={0}
                        max={app.sharesApplied}
                        value={rowAllottedShares}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setBatchOutcomes((prev) => ({
                            ...prev,
                            [app.id]: {
                              status: 'PARTIALLY_ALLOTTED',
                              shares: val,
                            },
                          }));
                        }}
                        className="w-full text-xs py-1.5 px-2 border border-slate-200 rounded-lg bg-white text-slate-800 font-mono"
                      />
                    ) : (
                      <div className="flex items-center justify-end font-mono font-semibold text-slate-800 px-2">
                        {rowAllottedShares} shares
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Allotted {formatINR(rowAllottedAmount)}</span>
                    <span>Refund {formatINR(rowRefundDue)}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Application / holder</th>
                  <th className="py-3 px-4">Applied shares</th>
                  <th className="py-3 px-4">Outcome</th>
                  <th className="py-3 px-4">Allotted shares</th>
                  <th className="py-3 px-4">Allotted amount</th>
                  <th className="py-3 px-4 text-right">Refund due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {batchAppList.map((app) => {
                  const state = batchOutcomes[app.id] || { status: app.status.code, shares: app.sharesAllotted || 0 };
                  const rowAllottedShares =
                    state.status === 'ALLOTTED'
                      ? app.sharesApplied
                      : state.status === 'NOT_ALLOTTED'
                      ? 0
                      : state.shares;
                  const rowAllottedAmount = rowAllottedShares * capPrice;
                  const rowRefundDue = Math.max(0, app.appliedAmount - rowAllottedAmount);

                  return (
                    <tr key={app.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-900 font-mono">
                          {app.referenceNumber}
                        </span>{' '}
                        · <span className="text-slate-800">{app.dematAccount.holderName}</span>
                      </td>

                      <td className="py-3.5 px-4 font-medium text-slate-700">
                        {app.sharesApplied}
                      </td>

                      <td className="py-3.5 px-4">
                        <select
                          value={state.status}
                          onChange={(e) => {
                            const newStatus = e.target.value as ApplicationStatusCode;
                            setBatchOutcomes((prev) => ({
                              ...prev,
                              [app.id]: {
                                status: newStatus,
                                shares: newStatus === 'ALLOTTED' ? app.sharesApplied : newStatus === 'NOT_ALLOTTED' ? 0 : 100,
                              },
                            }));
                          }}
                          className="text-xs py-1 px-2 border border-slate-200 rounded bg-white text-slate-800 font-medium"
                        >
                          <option value="ALLOTTED">Allotted</option>
                          <option value="PARTIALLY_ALLOTTED">Partially allotted</option>
                          <option value="NOT_ALLOTTED">Not allotted</option>
                        </select>
                      </td>

                      <td className="py-3.5 px-4">
                        {state.status === 'PARTIALLY_ALLOTTED' ? (
                          <input
                            type="number"
                            min={0}
                            max={app.sharesApplied}
                            value={rowAllottedShares}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setBatchOutcomes((prev) => ({
                                ...prev,
                                [app.id]: {
                                  status: 'PARTIALLY_ALLOTTED',
                                  shares: val,
                                },
                              }));
                            }}
                            className="w-20 text-xs py-1 px-2 border border-slate-200 rounded bg-white text-slate-800 font-mono"
                          />
                        ) : (
                          <span className="font-mono text-slate-800">{rowAllottedShares}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-mono font-medium text-slate-900">
                        {formatINR(rowAllottedAmount)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-slate-700">
                        {formatINR(rowRefundDue)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Batch Summary Row */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="text-xs text-slate-600">
              <span className="font-medium text-slate-800">{totalBatchAppliedShares} applied shares</span> · {formatINR(totalBatchAppliedAmount)} applied
            </div>
            <div className="text-right text-xs">
              <span className="font-bold text-slate-900">{totalBatchAllottedShares} allotted shares</span> ·{' '}
              <span className="font-bold text-emerald-800">
                {formatINR(totalBatchAllottedAmount)} allotted / {formatINR(totalBatchRefundDue)} refund
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-2">
            <Button
              variant="primary"
              onClick={handleBatchConfirm}
              isLoading={isSubmittingBatch}
              className="w-full sm:w-auto"
            >
              Confirm batch record
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleRunLookup()}
              className="w-full sm:w-auto"
            >
              Review source results
            </Button>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Existing outcomes shown for review. Verify shares and identifiers before confirming a batch update.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default VerifyAllotmentPage;
