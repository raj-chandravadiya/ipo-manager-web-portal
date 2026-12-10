import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  X,
  ChevronDown,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { ApplicationCategoryCode } from '@/types';
import {
  applicationApi,
  FormInitData,
  FormInitDematAccount,
  FormInitFundingSource,
  FormInitCategory,
  FormInitIpo,
} from '@/services/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { Alert } from '@/components/ui/Alert';
import { formatINR } from '@/utils/formatters';

interface ApplicationRowItem {
  id: string;
  dematAccountId: number;
  fundingSourceId: number;
  category: ApplicationCategoryCode | '';
  lots: number;
  commission: number;
  panNumber: string;
  error?: string;
}

export const NewApplicationPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    ipos: contextIpos,
    dematAccounts: contextDematAccounts,
    fundingSources: contextFundingSources,
    createApplication,
    refreshApplications,
  } = useData();

  // 1. Form Initialization State from Backend API
  const [formInit, setFormInit] = useState<FormInitData | null>(null);
  const [, setIsLoadingInit] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchInit = async () => {
      try {
        setIsLoadingInit(true);
        const res = await applicationApi.getFormInitData();
        if (res.success && res.data && isMounted) {
          setFormInit(res.data);
        }
      } catch (err) {
        console.error('Failed to load form initialization data from API:', err);
      } finally {
        if (isMounted) setIsLoadingInit(false);
      }
    };
    fetchInit();
    return () => {
      isMounted = false;
    };
  }, []);

  // Resolved dynamic lists with context fallbacks
  const dematAccountsList: FormInitDematAccount[] =
    formInit?.dematAccounts && formInit.dematAccounts.length > 0
      ? formInit.dematAccounts
      : contextDematAccounts.map((d) => ({
          id: d.id,
          holderName: d.holderName,
          panNumber: d.panNumber,
          holderType: d.holderType,
        }));

  const fundingSourcesList: FormInitFundingSource[] =
    formInit?.fundingSources && formInit.fundingSources.length > 0
      ? formInit.fundingSources
      : contextFundingSources.map((f) => ({
          id: f.id,
          displayLabel: f.displayLabel || `${f.investorName} · ${f.bank.displayName}`,
          investorName: f.investorName,
          dematAccountId: f.dematAccountId,
          bank: f.bank,
          fundingMethod: f.fundingMethod,
        }));

  const categoriesList: FormInitCategory[] =
    formInit?.categories && formInit.categories.length > 0
      ? formInit.categories
      : [
          { id: 1, code: 'RETAIL', displayName: 'Retail' },
          { id: 2, code: 'SHNI', displayName: 'sHNI' },
          { id: 3, code: 'BHNI', displayName: 'bHNI' },
          { id: 4, code: 'SHAREHOLDER', displayName: 'Shareholder' },
        ];

  const iposList: FormInitIpo[] = useMemo(() => {
    const raw =
      formInit?.ipos && formInit.ipos.length > 0
        ? formInit.ipos
        : (contextIpos as unknown as FormInitIpo[]);

    return raw
      .filter((i) => (i.status?.code || '').toUpperCase() !== 'UPCOMING')
      .sort((a, b) => {
        const dateCompare = (b.openDate || '').localeCompare(a.openDate || '');
        if (dateCompare !== 0) return dateCompare;
        return Number(b.id) - Number(a.id);
      });
  }, [formInit?.ipos, contextIpos]);

  // 2. Selected IPO - DEFAULT VALUE MUST NOT BE SELECTED (Requirement 1)
  const urlIpoParam = searchParams.get('ipo');
  const [selectedIpoId, setSelectedIpoId] = useState<number>(urlIpoParam ? Number(urlIpoParam) : 0);

  const activeIpo = selectedIpoId > 0 ? iposList.find((i) => i.id === selectedIpoId) || null : null;

  const lotSize = activeIpo?.lotSize || 0;
  const capPrice = activeIpo?.maxPrice || activeIpo?.minPrice || 0;
  const minInvestment = lotSize * capPrice;

  // 3. Dynamic Application Rows - Commission default 0%, Category default RETAIL
  const [applicationRows, setApplicationRows] = useState<ApplicationRowItem[]>(() => [
    {
      id: `app-row-${Date.now()}-0`,
      dematAccountId: 0,
      fundingSourceId: 0,
      category: 'RETAIL',
      lots: 1,
      commission: 0,
      panNumber: '',
    },
  ]);

  // UI status states
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Add new application row ("+" button)
  const handleAddRow = () => {
    const newRow: ApplicationRowItem = {
      id: `app-row-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      dematAccountId: 0,
      fundingSourceId: 0,
      category: 'RETAIL',
      lots: 1,
      commission: 0,
      panNumber: '',
    };

    setApplicationRows((prev) => [...prev, newRow]);
    setErrorMsg(null);
  };

  // Remove application row
  const handleRemoveRow = (id: string) => {
    setApplicationRows((prev) => prev.filter((r) => r.id !== id));
  };

  // Field change handler for any row
  const handleRowChange = <K extends keyof ApplicationRowItem>(
    id: string,
    field: K,
    value: ApplicationRowItem[K]
  ) => {
    setApplicationRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;

        const updated: ApplicationRowItem = { ...row, [field]: value, error: undefined };

        // When dematAccountId changes, auto-fill PAN and auto-match funding source
        if (field === 'dematAccountId') {
          const numVal = Number(value);
          const matchingDemat = dematAccountsList.find((d) => d.id === numVal);
          if (matchingDemat) {
            updated.panNumber = matchingDemat.panNumber || '';
            const matchingFunding = fundingSourcesList.find(
              (f) => f.dematAccountId === matchingDemat.id
            );
            if (matchingFunding) {
              updated.fundingSourceId = matchingFunding.id;
            }
          } else {
            updated.panNumber = '';
          }
        }

        return updated;
      })
    );
  };

  // Stepper increment/decrement for lots
  const handleLotsChange = (id: string, delta: number) => {
    setApplicationRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const currentLots = Number(row.lots) || 1;
        const nextLots = Math.max(1, currentLots + delta);
        return { ...row, lots: nextLots, error: undefined };
      })
    );
  };

  // Frontend validation:
  // - Third Party accounts CAN have multiple applications in the same category! (Only duplicate if same non-empty PAN)
  // - Non-third-party accounts (OWN, FAMILY_FRIEND) cannot have duplicate categories in this batch.
  const configuredRows = applicationRows.filter(
    (r) => r.dematAccountId > 0 && r.category !== ''
  );

  const duplicateRowsInBatch = useMemo(() => {
    return configuredRows.filter((row, idx) => {
      const demat = dematAccountsList.find((d) => d.id === row.dematAccountId);
      const isThirdParty = demat?.holderType?.code === 'THIRD_PARTY';

      return configuredRows.some((other, otherIdx) => {
        if (otherIdx === idx) return false;
        if (other.dematAccountId !== row.dematAccountId) return false;

        // Third Party accounts:
        // Multiple applications under the SAME category ARE allowed!
        // Only duplicate if identical non-empty PAN number is applied in the same category twice
        if (isThirdParty) {
          const pan1 = (row.panNumber || '').trim().toUpperCase();
          const pan2 = (other.panNumber || '').trim().toUpperCase();
          if (pan1 && pan2 && pan1 === pan2 && other.category === row.category) {
            return true;
          }
          return false;
        }

        // Non-third-party (OWN, FAMILY_FRIEND): cannot have same category twice
        return other.category === row.category;
      });
    });
  }, [configuredRows, dematAccountsList]);

  const hasDuplicateInBatch = duplicateRowsInBatch.length > 0;

  // Calculate Batch Totals based on configured rows
  const totalLots = configuredRows.reduce((sum, r) => sum + (Number(r.lots) || 0), 0);
  const totalShares = activeIpo ? totalLots * lotSize : 0;
  const totalInvestmentAmount = activeIpo ? totalShares * capPrice : 0;

  // Form validity (IPO must be selected, all active rows configured, no batch duplicates)
  const isAllRowsFilled =
    applicationRows.length > 0 &&
    applicationRows.every(
      (r) => r.dematAccountId > 0 && r.fundingSourceId > 0 && r.category !== '' && r.lots > 0
    );

  const canSubmit =
    !isSubmitting &&
    Boolean(activeIpo) &&
    selectedIpoId > 0 &&
    isAllRowsFilled &&
    !hasDuplicateInBatch &&
    totalLots > 0;

  // Handle Submission with Partial Success / Failure Persistence
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !activeIpo) return;

    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const succeededRowIds = new Set<string>();
    const createdStatuses = new Set<string>();
    const rowErrors: Record<string, string> = {};
    let succeededCount = 0;
    let failedCount = 0;

    for (const row of applicationRows) {
      if (!row.dematAccountId || !row.fundingSourceId || !row.category) continue;

      const matchedDemat = dematAccountsList.find((d) => d.id === row.dematAccountId);
      const isThirdParty = matchedDemat?.holderType?.code === 'THIRD_PARTY';

      const res = await createApplication({
        ipoId: activeIpo.id,
        dematAccountId: row.dematAccountId,
        fundingSourceId: row.fundingSourceId,
        applicationTypeCode: isThirdParty || row.commission > 0 ? 'THIRD_PARTY' : 'NORMAL',
        categoryCode: row.category as ApplicationCategoryCode,
        lotsApplied: row.lots,
        actualFundedAmount: row.lots * lotSize * capPrice,
        commissionRate: row.commission,
        panNumber: row.panNumber ? row.panNumber.trim().toUpperCase() : undefined,
      });

      if (res.success) {
        succeededRowIds.add(row.id);
        if (res.data?.status?.code) {
          createdStatuses.add(res.data.status.code);
        }
        succeededCount++;
      } else {
        failedCount++;
        rowErrors[row.id] = res.error || 'Failed to submit application';
      }
    }

    if (succeededCount > 0) {
      await refreshApplications();
    }

    // If some fail, show ONLY failed applications on page. Successful ones are removed!
    if (failedCount > 0) {
      setApplicationRows((prev) =>
        prev
          .filter((r) => !succeededRowIds.has(r.id))
          .map((r) => ({
            ...r,
            error: rowErrors[r.id],
          }))
      );

      if (succeededCount > 0) {
        setErrorMsg(
          `${succeededCount} application${
            succeededCount > 1 ? 's' : ''
          } submitted successfully and saved to DB. ${failedCount} application${
            failedCount > 1 ? 's' : ''
          } failed due to validation rules. Please review the remaining application${
            failedCount > 1 ? 's' : ''
          } below.`
        );
      } else {
        setErrorMsg(
          `Failed to submit ${failedCount} application${
            failedCount > 1 ? 's' : ''
          }. Please review the errors shown below.`
        );
      }
      setIsSubmitting(false);
    } else {
      // All succeeded!
      const targetTab =
        createdStatuses.size === 1
          ? Array.from(createdStatuses)[0]
          : createdStatuses.has('ALLOTMENT')
          ? 'ALLOTMENT'
          : createdStatuses.has('LISTED')
          ? 'LISTED'
          : 'PENDING';

      setApplicationRows([]);
      setSuccessMsg(
        `Successfully submitted all ${succeededCount} application${
          succeededCount > 1 ? 's' : ''
        }!`
      );
      setTimeout(() => {
        navigate(`/applications${targetTab && targetTab !== 'PENDING' ? `?status=${targetTab}` : ''}`);
      }, 1200);
    }
  };

  const getRowDerived = (row: ApplicationRowItem) => {
    const isConfigured = row.dematAccountId > 0;
    const rowShares = isConfigured && activeIpo ? (Number(row.lots) || 1) * lotSize : 0;
    const rowBidAmount = activeIpo ? rowShares * capPrice : 0;
    const isRowDuplicateInBatch =
      isConfigured && duplicateRowsInBatch.some((r) => r.id === row.id);
    const hasRowError = Boolean(row.error);
    const hasWarning = isRowDuplicateInBatch || hasRowError;
    const selectedDemat = dematAccountsList.find((d) => d.id === row.dematAccountId);
    const hasAccountPan = Boolean(
      selectedDemat?.panNumber && selectedDemat.panNumber.trim().length > 0
    );

    return {
      isConfigured,
      rowShares,
      rowBidAmount,
      isRowDuplicateInBatch,
      hasRowError,
      hasWarning,
      hasAccountPan,
    };
  };

  const renderDematSelect = (row: ApplicationRowItem, hasWarning: boolean) => (
    <div className="relative">
      <select
        value={row.dematAccountId.toString()}
        onChange={(e) =>
          handleRowChange(row.id, 'dematAccountId', Number(e.target.value))
        }
        className={`w-full h-9 text-xs sm:text-sm pl-3 pr-7 rounded-lg border bg-white text-slate-800 font-normal focus:outline-none focus:ring-1 appearance-none cursor-pointer transition-colors ${
          hasWarning
            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-200'
            : 'border-slate-200 hover:border-slate-300 focus:border-forest-800 focus:ring-forest-800/20'
        }`}
      >
        <option value="0" className="text-slate-500">
          Select Demat Account
        </option>
        {dematAccountsList.map((d) => (
          <option key={d.id} value={d.id.toString()} className="text-slate-800">
            {d.holderName}
            {d.holderType ? ` · ${d.holderType.displayName}` : ''}
          </option>
        ))}
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
    </div>
  );

  const renderFundingSelect = (row: ApplicationRowItem) => (
    <div className="relative">
      <select
        value={row.fundingSourceId.toString()}
        onChange={(e) =>
          handleRowChange(row.id, 'fundingSourceId', Number(e.target.value))
        }
        className="w-full h-9 text-xs sm:text-sm pl-3 pr-7 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-800 font-normal focus:outline-none focus:border-forest-800 focus:ring-1 focus:ring-forest-800/20 appearance-none cursor-pointer transition-colors"
      >
        <option value="0" className="text-slate-500">
          Select Funding Source
        </option>
        {fundingSourcesList.map((f) => (
          <option key={f.id} value={f.id.toString()} className="text-slate-800">
            {f.displayLabel || `${f.investorName} · ${f.bank?.displayName || ''}`}
          </option>
        ))}
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
    </div>
  );

  const renderCategorySelect = (row: ApplicationRowItem) => (
    <div className="relative">
      <select
        value={row.category}
        onChange={(e) =>
          handleRowChange(
            row.id,
            'category',
            e.target.value as ApplicationCategoryCode
          )
        }
        className="w-full h-9 text-xs sm:text-sm pl-3 pr-7 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-800 font-normal focus:outline-none focus:border-forest-800 focus:ring-1 focus:ring-forest-800/20 appearance-none cursor-pointer transition-colors"
      >
        {categoriesList.map((c) => (
          <option key={c.id} value={c.code} className="text-slate-800">
            {c.displayName}
          </option>
        ))}
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
    </div>
  );

  const renderLotsStepper = (row: ApplicationRowItem) => (
    <div className="h-9 border border-slate-200 hover:border-slate-300 rounded-lg flex items-center bg-white overflow-hidden px-1 transition-colors">
      <button
        type="button"
        onClick={() => handleLotsChange(row.id, -1)}
        className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors text-sm font-semibold select-none"
      >
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        step={1}
        value={row.lots}
        onChange={(e) =>
          handleRowChange(
            row.id,
            'lots',
            Math.max(1, parseInt(e.target.value) || 1)
          )
        }
        className="w-full text-center text-xs font-semibold text-slate-800 focus:outline-none bg-transparent"
      />
      <button
        type="button"
        onClick={() => handleLotsChange(row.id, 1)}
        className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors text-sm font-semibold select-none"
      >
        +
      </button>
    </div>
  );

  const renderCommissionInput = (row: ApplicationRowItem) => (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      max={100}
      step="any"
      value={row.commission}
      placeholder="0"
      onChange={(e) => {
        const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
        handleRowChange(
          row.id,
          'commission',
          Math.min(100, Math.max(0, isNaN(val) ? 0 : val))
        );
      }}
      className="w-full h-9 text-xs sm:text-sm text-center text-slate-800 py-1.5 px-2 rounded-lg border border-slate-200 hover:border-slate-300 bg-white focus:outline-none focus:border-forest-800 focus:ring-1 focus:ring-forest-800/20 transition-colors"
    />
  );

  const renderPanInput = (row: ApplicationRowItem, hasAccountPan: boolean) =>
    hasAccountPan ? (
      <input
        type="text"
        maxLength={10}
        value={row.panNumber}
        readOnly
        title="PAN registered with Demat account"
        className="w-full h-9 text-xs sm:text-sm font-mono font-medium text-slate-500 py-1.5 px-3 uppercase rounded-lg border border-slate-200 bg-slate-100/90 cursor-not-allowed select-none transition-colors"
      />
    ) : (
      <input
        type="text"
        maxLength={10}
        autoCapitalize="characters"
        value={row.panNumber}
        placeholder="Enter PAN"
        onChange={(e) =>
          handleRowChange(row.id, 'panNumber', e.target.value.toUpperCase())
        }
        className="w-full h-9 text-xs sm:text-sm font-mono font-medium text-slate-800 py-1.5 px-3 uppercase rounded-lg border border-slate-200 hover:border-slate-300 bg-white focus:outline-none focus:border-forest-800 focus:ring-1 focus:ring-forest-800/20 transition-colors"
      />
    );

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-8">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER & BREADCRUMB                                                */}
      {/* ========================================================================= */}
      <div>
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <Link to="/applications" className="hover:text-slate-800 transition-colors font-medium">
            Applications
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-medium">New applications</span>
        </div>

        <PageHeader
          title="New applications"
          description="Manage multiple accounts and review every bid in one place."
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

      {/* Alerts */}
      {successMsg && (
        <Alert variant="success" title="Success">
          {successMsg}
        </Alert>
      )}

      {errorMsg && (
        <Alert variant="error" title="Submission Error">
          {errorMsg}
        </Alert>
      )}

      {hasDuplicateInBatch && (
        <Alert variant="error" title="Duplicate Application Detected">
          The same account and category cannot be submitted multiple times with the same PAN in this batch.
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* ========================================================================= */}
        {/* 2. TOP CARD: SELECT IPO & ISSUE STATS                                     */}
        {/* ========================================================================= */}
        <Card className="border-slate-200 shadow-xs bg-white overflow-visible">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-6">
              {/* Left: Searchable IPO Dropdown (all non-UPCOMING IPOs sorted Open Date DESC) */}
              <div className="flex-1 lg:max-w-lg">
                <SearchableSelect
                  label="SELECT IPO"
                  value={selectedIpoId > 0 ? selectedIpoId.toString() : ''}
                  onChange={(val) => setSelectedIpoId(Number(val) || 0)}
                  placeholder="Select IPO"
                  searchPlaceholder="Search IPO..."
                  emptyText="No matching IPOs found"
                  options={iposList.map((i) => ({
                    value: i.id.toString(),
                    label: i.companyName,
                    badge: i.status?.displayName || i.status?.code,
                    searchText: `${i.companyName} ${i.symbol || ''} ${i.status?.displayName || ''} ${i.openDate || ''}`,
                  }))}
                />
              </div>

              {/* Vertical Divider for desktop */}
              <div className="hidden lg:block w-px h-10 bg-slate-200" />

              {/* Right: 3 Clean Stats (3-col row on mobile, inline flex on desktop) */}
              <div className="grid grid-cols-3 md:flex md:flex-wrap items-center gap-2 sm:gap-10 text-slate-700 pt-1 lg:pt-0 border-t border-slate-100 lg:border-t-0">
                {/* 1. Issue Price */}
                <div className="flex flex-col">
                  <span className="text-[11px] sm:text-xs text-slate-400 font-normal">Issue price</span>
                  <div className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
                    {activeIpo ? (
                      <>
                        ₹{capPrice}{' '}
                        <span className="hidden sm:inline text-xs font-normal text-slate-500">/ share</span>
                      </>
                    ) : (
                      <span className="text-slate-400 font-normal">—</span>
                    )}
                  </div>
                </div>

                {/* 2. Lot Size */}
                <div className="flex flex-col">
                  <span className="text-[11px] sm:text-xs text-slate-400 font-normal">Lot size</span>
                  <div className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
                    {activeIpo ? (
                      `${lotSize} shares`
                    ) : (
                      <span className="text-slate-400 font-normal">—</span>
                    )}
                  </div>
                </div>

                {/* 3. Minimum Investment */}
                <div className="flex flex-col">
                  <span className="text-[11px] sm:text-xs text-slate-400 font-normal truncate">
                    Min. / lot
                  </span>
                  <div className="text-sm sm:text-base font-bold text-slate-900 mt-0.5 truncate">
                    {activeIpo ? (
                      formatINR(minInvestment)
                    ) : (
                      <span className="text-slate-400 font-normal">—</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ========================================================================= */}
        {/* 3A. APPLICATIONS LIST (MOBILE CARDS - ZERO HORIZONTAL SCROLL)             */}
        {/* ========================================================================= */}
        <div className="md:hidden space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">Applications</h3>
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200/60">
                {configuredRows.length}
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              {activeIpo ? `1 lot = ${lotSize} shares` : 'Comm: 0–100%'}
            </span>
          </div>

          {applicationRows.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-6 text-center space-y-2.5">
              <p className="text-xs font-medium text-slate-500">No applications remaining</p>
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add an application</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {applicationRows.map((row, index) => {
                const {
                  isConfigured,
                  rowShares,
                  rowBidAmount,
                  isRowDuplicateInBatch,
                  hasWarning,
                  hasAccountPan,
                } = getRowDerived(row);

                return (
                  <div
                    key={row.id}
                    className={`rounded-xl border shadow-2xs p-3.5 space-y-3 transition-colors ${
                      hasWarning
                        ? 'bg-rose-50/40 border-rose-300'
                        : 'bg-white border-slate-200/90'
                    }`}
                  >
                    {/* Card Header: Index + Bid Amount + Remove */}
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded bg-emerald-50 text-emerald-800 border border-emerald-200/70 inline-flex items-center justify-center text-xs font-bold shrink-0">
                          {index + 1}
                        </span>
                        {isConfigured && activeIpo ? (
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {formatINR(rowBidAmount)}{' '}
                            <span className="font-normal text-slate-500">· {rowShares} shares</span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 font-medium">
                            {isConfigured ? 'Select an IPO above' : 'Configure application'}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
                        title="Remove application"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Demat Account & Funding Source */}
                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Demat Account <span className="text-rose-500">*</span>
                        </label>
                        {renderDematSelect(row, hasWarning)}
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Funding Source <span className="text-rose-500">*</span>
                        </label>
                        {renderFundingSelect(row)}
                      </div>

                      {/* Category & Lots */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Category <span className="text-rose-500">*</span>
                          </label>
                          {renderCategorySelect(row)}
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Lots <span className="text-rose-500">*</span>
                          </label>
                          {renderLotsStepper(row)}
                        </div>
                      </div>

                      {/* Commission & PAN */}
                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Comm %
                          </label>
                          {renderCommissionInput(row)}
                        </div>
                        <div className="col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            PAN Number
                          </label>
                          {renderPanInput(row, hasAccountPan)}
                        </div>
                      </div>
                    </div>

                    {(isRowDuplicateInBatch || row.error) && (
                      <div className="text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-200/80 rounded-lg px-2.5 py-1.5">
                        {row.error || 'Duplicate account / PAN & category'}
                      </div>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={handleAddRow}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-50/80 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/70 text-xs font-semibold transition-colors shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add another application</span>
              </button>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* 3B. APPLICATIONS TABLE CARD (DESKTOP)                                     */}
        {/* ========================================================================= */}
        <Card className="hidden md:block border-slate-200 shadow-xs bg-white">
          <CardContent className="p-4 sm:p-5 space-y-3.5">
            {/* Header: Title + Badge + Lot/Comm Helper */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Applications</h3>
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200/60">
                  {configuredRows.length}
                </span>
              </div>

              <div className="text-xs text-slate-400 font-normal">
                {activeIpo
                  ? `1 lot = ${lotSize} shares · Commission: 0-100%`
                  : 'Commission: 0-100%'}
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[960px]">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-2.5 px-2.5 w-10 text-center">#</th>
                    <th className="py-2.5 px-2.5 min-w-[190px]">DEMAT ACCOUNT *</th>
                    <th className="py-2.5 px-2.5 min-w-[190px]">FUNDING SOURCE *</th>
                    <th className="py-2.5 px-2.5 w-32">CATEGORY *</th>
                    <th className="py-2.5 px-2.5 w-32">LOTS *</th>
                    <th className="py-2.5 px-2.5 w-24">COMM %</th>
                    <th className="py-2.5 px-2.5 w-36">PAN NUMBER</th>
                    <th className="py-2.5 px-2.5 w-32">BID AMOUNT</th>
                    <th className="py-2.5 px-2 w-8 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {applicationRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <p className="text-sm font-medium text-slate-600">
                            No applications remaining
                          </p>
                          <button
                            type="button"
                            onClick={handleAddRow}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add an application</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    applicationRows.map((row, index) => {
                      const {
                        isConfigured,
                        rowShares,
                        rowBidAmount,
                        isRowDuplicateInBatch,
                        hasWarning,
                        hasAccountPan,
                      } = getRowDerived(row);

                      return (
                        <tr
                          key={row.id}
                          className={`transition-colors ${
                            hasWarning ? 'bg-rose-50/40' : 'hover:bg-slate-50/60'
                          }`}
                        >
                          {/* 1. # Column */}
                          <td className="py-2.5 px-2.5 text-center align-top pt-3.5">
                            <span className="w-6 h-6 rounded bg-emerald-50 text-emerald-800 border border-emerald-200/70 inline-flex items-center justify-center text-xs font-bold">
                              {index + 1}
                            </span>
                          </td>

                          {/* 2. Demat Account */}
                          <td className="py-2.5 px-2.5 align-top">
                            {renderDematSelect(row, hasWarning)}
                            {isRowDuplicateInBatch && (
                              <div className="text-[10px] text-rose-600 mt-0.5">
                                Duplicate account / PAN &amp; category
                              </div>
                            )}
                            {row.error && (
                              <div className="text-[10px] text-rose-600 font-semibold mt-1 leading-tight">
                                {row.error}
                              </div>
                            )}
                          </td>

                          {/* 3. Funding Source */}
                          <td className="py-2.5 px-2.5 align-top">
                            {renderFundingSelect(row)}
                          </td>

                          {/* 4. Category */}
                          <td className="py-2.5 px-2.5 align-top">
                            {renderCategorySelect(row)}
                          </td>

                          {/* 5. Lots */}
                          <td className="py-2.5 px-2.5 align-top">
                            {renderLotsStepper(row)}
                          </td>

                          {/* 6. Commission % */}
                          <td className="py-2.5 px-2.5 align-top">
                            {renderCommissionInput(row)}
                          </td>

                          {/* 7. PAN Number */}
                          <td className="py-2.5 px-2.5 align-top">
                            {renderPanInput(row, hasAccountPan)}
                          </td>

                          {/* 8. Bid Amount */}
                          <td className="py-2.5 px-2.5 align-top">
                            {isConfigured && activeIpo ? (
                              <div className="flex flex-col pt-1">
                                <span className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                                  {formatINR(rowBidAmount)}
                                </span>
                                <span className="text-[11px] text-slate-400 mt-0.5 leading-tight">
                                  {rowShares} shares
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400 pt-2 block">—</span>
                            )}
                          </td>

                          {/* 9. Action */}
                          <td className="py-2.5 px-2 text-center align-top pt-2">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(row.id)}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                              title="Remove application"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Row inside Table Card: Add Another Application */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50/80 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/70 text-xs font-semibold transition-colors shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add another application</span>
              </button>
            </div>
          </CardContent>
        </Card>

        {/* ========================================================================= */}
        {/* 4. BOTTOM SUMMARY CARD                                                    */}
        {/* ========================================================================= */}
        <Card className="border-slate-200 shadow-xs bg-white">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-6">
              {/* Left Side: Metrics */}
              <div className="space-y-3 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-10">
                <div className="grid grid-cols-3 sm:flex sm:items-center gap-3 sm:gap-10">
                  {/* 1. Applications */}
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      APPLICATIONS
                    </span>
                    <span className="text-base sm:text-xl font-bold text-slate-900 mt-0.5 sm:mt-1">
                      {configuredRows.length}
                    </span>
                  </div>

                  {/* 2. Total Lots */}
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      TOTAL LOTS
                    </span>
                    <span className="text-base sm:text-xl font-bold text-slate-900 mt-0.5 sm:mt-1">
                      {totalLots}
                    </span>
                  </div>

                  {/* 3. Total Shares */}
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      TOTAL SHARES
                    </span>
                    <span className="text-base sm:text-xl font-bold text-slate-900 mt-0.5 sm:mt-1">
                      {activeIpo ? totalShares.toLocaleString('en-IN') : '0'}
                    </span>
                  </div>
                </div>

                {/* 4. Total Bid Capital (Mint green highlighted box) */}
                <div className="bg-emerald-50 rounded-xl px-4 py-2 border border-emerald-200/60 flex items-center justify-between sm:flex-col sm:items-start sm:justify-center">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                    TOTAL BID CAPITAL
                  </span>
                  <span className="text-lg sm:text-2xl font-bold text-emerald-950 font-mono sm:mt-0.5 leading-tight">
                    {activeIpo ? formatINR(totalInvestmentAmount) : '₹0'}
                  </span>
                </div>
              </div>

              {/* Right Side: Cancel & Submit Buttons */}
              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/applications')}
                  disabled={isSubmitting}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors shadow-2xs"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#0e4b3e] hover:bg-[#09362c] text-white text-sm font-semibold transition-colors shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>
                    {!activeIpo || selectedIpoId === 0
                      ? 'Select an IPO to submit'
                      : `Submit ${configuredRows.length > 0 ? configuredRows.length : ''} application${
                          configuredRows.length !== 1 ? 's' : ''
                        }`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
};

export default NewApplicationPage;
