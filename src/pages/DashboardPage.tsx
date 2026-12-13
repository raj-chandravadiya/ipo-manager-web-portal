import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ApplicationDetailModal } from '@/components/applications/ApplicationDetailModal';
import { formatINR } from '@/utils/formatters';
import { usePrivacy, HIDDEN_AMOUNT, HIDDEN_PERCENT } from '@/context/PrivacyContext';
import {
  applicationApi,
  dashboardApi,
  type DashboardApplicationStatusData,
  type DashboardCapitalAllocationData,
  type DashboardDematBreakdownItem,
  type DashboardIpoBreakdownItem,
  type DashboardNetProfitData,
  type DashboardRecentApplicationItem,
  type DashboardReturnWaterfallData,
} from '@/services/api';
import type { Application } from '@/types';

const CardSkeleton: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <div className="animate-pulse space-y-3 py-2">
    {Array.from({ length: lines }).map((_, idx) => (
      <div
        key={idx}
        className={`h-4 rounded bg-slate-200/80 ${idx === 0 ? 'w-1/2' : 'w-full'}`}
      />
    ))}
  </div>
);

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { hideFinancials, maskFinancialValue } = usePrivacy();

  const [netProfit, setNetProfit] = useState<DashboardNetProfitData | null>(null);
  const [netProfitLoading, setNetProfitLoading] = useState(true);

  const [capitalAlloc, setCapitalAlloc] = useState<DashboardCapitalAllocationData | null>(null);
  const [capitalAllocLoading, setCapitalAllocLoading] = useState(true);

  const [waterfall, setWaterfall] = useState<DashboardReturnWaterfallData | null>(null);
  const [waterfallLoading, setWaterfallLoading] = useState(true);

  const [appStatus, setAppStatus] = useState<DashboardApplicationStatusData | null>(null);
  const [appStatusLoading, setAppStatusLoading] = useState(true);

  const [ipoBreakdown, setIpoBreakdown] = useState<DashboardIpoBreakdownItem[]>([]);
  const [ipoLoading, setIpoLoading] = useState(true);

  const [dematBreakdown, setDematBreakdown] = useState<DashboardDematBreakdownItem[]>([]);
  const [dematLoading, setDematLoading] = useState(true);

  const [recentApps, setRecentApps] = useState<DashboardRecentApplicationItem[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);

  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const loadDashboardBlocks = useCallback(() => {
    setNetProfitLoading(true);
    dashboardApi
      .getNetProfit()
      .then((res) => {
        if (res?.success && res.data) setNetProfit(res.data);
      })
      .catch((err) => console.error('Failed to load net profit block:', err))
      .finally(() => setNetProfitLoading(false));

    setCapitalAllocLoading(true);
    dashboardApi
      .getCapitalAllocation()
      .then((res) => {
        if (res?.success && res.data) setCapitalAlloc(res.data);
      })
      .catch((err) => console.error('Failed to load capital allocation block:', err))
      .finally(() => setCapitalAllocLoading(false));

    setWaterfallLoading(true);
    dashboardApi
      .getReturnWaterfall()
      .then((res) => {
        if (res?.success && res.data) setWaterfall(res.data);
      })
      .catch((err) => console.error('Failed to load return waterfall block:', err))
      .finally(() => setWaterfallLoading(false));

    setAppStatusLoading(true);
    dashboardApi
      .getApplicationStatus()
      .then((res) => {
        if (res?.success && res.data) setAppStatus(res.data);
      })
      .catch((err) => console.error('Failed to load application status block:', err))
      .finally(() => setAppStatusLoading(false));

    setIpoLoading(true);
    dashboardApi
      .getBreakdownByIpo()
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) setIpoBreakdown(res.data);
      })
      .catch((err) => console.error('Failed to load IPO breakdown block:', err))
      .finally(() => setIpoLoading(false));

    setDematLoading(true);
    dashboardApi
      .getBreakdownByDemat()
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) setDematBreakdown(res.data);
      })
      .catch((err) => console.error('Failed to load Demat breakdown block:', err))
      .finally(() => setDematLoading(false));

    setRecentLoading(true);
    dashboardApi
      .getRecentApplications(5)
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) setRecentApps(res.data);
      })
      .catch((err) => console.error('Failed to load recent applications block:', err))
      .finally(() => setRecentLoading(false));
  }, []);

  useEffect(() => {
    loadDashboardBlocks();
  }, [loadDashboardBlocks]);

  const handleOpenApplication = async (applicationId: number) => {
    try {
      const res = await applicationApi.getApplicationById(applicationId);
      if (res?.success && res.data) {
        setSelectedApp(res.data);
        setIsDetailModalOpen(true);
      }
    } catch (err) {
      console.error('Failed to open application detail:', err);
    }
  };

  // Compute SVG sparkline points dynamically from realized profit trajectory
  const sparklineSvg = useMemo(() => {
    const points = netProfit?.sparkline || [];
    if (points.length === 0) {
      return {
        linePath: 'M 0,48 L 300,48',
        areaPath: 'M 0,48 L 300,48 L 300,60 L 0,60 Z',
        endX: 300,
        endY: 48,
      };
    }

    const values = points.map((p) => p.cumulativeProfit);
    const minVal = Math.min(0, ...values);
    const maxVal = Math.max(1, ...values);
    const range = maxVal - minVal || 1;

    const coords =
      points.length === 1
        ? [
            { x: 0, y: 50 },
            {
              x: 300,
              y: Number((52 - ((values[0]! - minVal) / range) * 38).toFixed(1)),
            },
          ]
        : values.map((val, idx) => {
            const x = Number(((idx / (values.length - 1)) * 300).toFixed(1));
            const y = Number((52 - ((val - minVal) / range) * 38).toFixed(1));
            return { x, y };
          });

    const linePath = coords
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x},${pt.y}`)
      .join(' ');
    const last = coords[coords.length - 1]!;
    const areaPath = `${linePath} L ${last.x},60 L 0,60 Z`;

    return {
      linePath,
      areaPath,
      endX: last.x,
      endY: last.y,
    };
  }, [netProfit]);

  const totalAppsCount = appStatus?.totalApplications || 0;
  const pctFor = (count: number) =>
    totalAppsCount > 0 ? `${((count / totalAppsCount) * 100).toFixed(1)}%` : '0%';

  const displayedIpoRows = useMemo(() => {
    const activeOrAllotted = ipoBreakdown.filter(
      (i) => i.allottedAmount > 0 || i.grossRevenue > 0 || i.netProfit !== 0,
    );
    const source = activeOrAllotted.length > 0 ? activeOrAllotted : ipoBreakdown;
    return source.slice(0, 6);
  }, [ipoBreakdown]);

  const ipoPortfolioTotalNet = useMemo(
    () => ipoBreakdown.reduce((acc, row) => acc + row.netProfit, 0),
    [ipoBreakdown],
  );

  const displayedDemats = useMemo(() => {
    const maxVal = Math.max(
      1,
      ...dematBreakdown.map((d) =>
        Math.max(0, d.netProfit) > 0 ? d.netProfit : d.allottedAmount || d.appliedAmount,
      ),
    );
    const useProfitMetric = dematBreakdown.some((d) => d.netProfit !== 0);
    return {
      useProfitMetric,
      maxVal,
      items: dematBreakdown.slice(0, 5),
    };
  }, [dematBreakdown]);

  const getStatusBadgeClasses = (displayStatus: DashboardRecentApplicationItem['displayStatus']) => {
    switch (displayStatus) {
      case 'Allotted':
      case 'Settled':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'Partially allotted':
      case 'Pending':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Not allotted':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'Closed':
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-8">
      {/* Top Header */}
      <PageHeader
        title="Your portfolio, at a glance"
        description="A clear view of your IPO capital and returns."
        className="flex-row items-center justify-between gap-3"
        actions={
          <Button
            variant="primary"
            onClick={() => navigate('/applications/new')}
            aria-label="New application"
            className="flex items-center justify-center gap-2 w-9 h-9 p-0 md:w-auto md:h-auto md:px-4 md:py-2 shrink-0"
          >
            <span className="text-base leading-none">+</span>
            <span className="hidden md:inline">New application</span>
          </Button>
        }
      />

      {/* Top Row: Block 1 (Net Realized Profit) & Block 2 (Capital Allocation) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5">
        {/* Block 1: Dark Hero Card - NET REALIZED PROFIT */}
        <div className="lg:col-span-5 bg-[#06261f] text-white p-4 sm:p-6 rounded-xl flex flex-col justify-between shadow-sm relative overflow-hidden border border-[#0d3f34]">
          {netProfitLoading ? (
            <div className="animate-pulse space-y-3 sm:space-y-4">
              <div className="h-3 w-28 bg-emerald-800/70 rounded" />
              <div className="h-9 sm:h-10 w-44 bg-emerald-800/70 rounded" />
              <div className="h-5 w-52 bg-emerald-800/70 rounded" />
              <div className="h-12 sm:h-16 w-full bg-emerald-900/60 rounded mt-4 sm:mt-6" />
            </div>
          ) : (
            <>
              <div className="relative z-10 space-y-1.5 sm:space-y-2">
                <div className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
                  NET REALIZED PROFIT
                </div>
                <div className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                  {maskFinancialValue(formatINR(netProfit?.netRealizedProfit ?? 0))}
                </div>
                <div className="flex items-center gap-2 pt-0.5 sm:pt-1 flex-wrap">
                  <span className="inline-block bg-[#0e4b3e] text-emerald-300 text-[11px] sm:text-xs font-bold px-2 py-0.5 rounded border border-emerald-500/30">
                    {hideFinancials
                      ? `${HIDDEN_PERCENT} ROI`
                      : `${(netProfit?.roiPercentage ?? 0).toFixed(2)}% ROI`}
                  </span>
                  <span className="text-[11px] sm:text-xs text-emerald-100/70">
                    on{' '}
                    {maskFinancialValue(
                      formatINR(
                        (netProfit?.realizedAllottedCapital ?? 0) > 0
                          ? netProfit!.realizedAllottedCapital
                          : netProfit?.totalAllottedCapital ?? 0,
                      ),
                    )}{' '}
                    allotted capital
                  </span>
                </div>
              </div>

              {/* Sparkline curve */}
              <div className="relative z-10 pt-4 sm:pt-8 pb-0.5 sm:pb-1">
                {hideFinancials ? (
                  <div className="h-11 sm:h-16 flex items-center justify-center border border-dashed border-emerald-500/30 rounded-lg bg-[#041b16]/40 text-[11px] text-emerald-200/70 font-medium">
                    Profit trend hidden
                  </div>
                ) : (
                  <svg
                    className="w-full h-11 sm:h-16 overflow-visible"
                    viewBox="0 0 300 60"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34d399" stopOpacity="0.25" />
                        <stop offset="100%" stopColor="#34d399" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    <path d={sparklineSvg.areaPath} fill="url(#profitGrad)" />
                    <path
                      d={sparklineSvg.linePath}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <circle cx={sparklineSvg.endX} cy={sparklineSvg.endY} r="3.5" fill="#34d399" />
                  </svg>
                )}
                <div className="flex items-center justify-between text-[11px] text-emerald-200/60 pt-1.5 sm:pt-2 font-medium">
                  <span>{netProfit?.startLabel || 'All time'}</span>
                  <span>
                    {netProfit?.endLabel
                      ? `${netProfit.endLabel} · ${netProfit.realizedCount} realized`
                      : `${netProfit?.realizedCount ?? 0} realized exits`}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Mobile Capital Allocation: 2x2 Spaced White Blocks + Compact Refund Strip */}
        <div className="md:hidden space-y-2.5">
          {capitalAllocLoading ? (
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <CardSkeleton lines={3} />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3.5 space-y-0.5">
                  <div className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                    APPLIED CAPITAL
                  </div>
                  <div className="text-base font-bold text-slate-900 tracking-tight truncate">
                    {maskFinancialValue(formatINR(capitalAlloc?.appliedCapital ?? 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {capitalAlloc?.totalApplications ?? 0}{' '}
                    {capitalAlloc?.totalApplications === 1 ? 'application' : 'applications'}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3.5 space-y-0.5">
                  <div className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                    ACTUAL FUNDED
                  </div>
                  <div className="text-base font-bold text-slate-900 tracking-tight truncate">
                    {maskFinancialValue(formatINR(capitalAlloc?.actualFunded ?? 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {hideFinancials
                      ? `${HIDDEN_PERCENT} of applied`
                      : `${capitalAlloc?.fundedPercentage ?? 0}% of applied`}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3.5 space-y-0.5">
                  <div className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                    ALLOTTED CAPITAL
                  </div>
                  <div className="text-base font-bold text-slate-900 tracking-tight truncate">
                    {maskFinancialValue(formatINR(capitalAlloc?.allottedCapital ?? 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">Allocated equity</div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3.5 space-y-0.5">
                  <div className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                    TOTAL REFUNDS
                  </div>
                  <div className="text-base font-bold text-slate-900 tracking-tight truncate">
                    {maskFinancialValue(formatINR(capitalAlloc?.totalRefunds ?? 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">Unblocked amount</div>
                </div>
              </div>

              <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl px-3.5 py-2.5 flex items-center justify-between text-[11px]">
                <span className="text-slate-600 font-medium">
                  Refunds received{' '}
                  <span className="font-bold text-slate-900">
                    {maskFinancialValue(formatINR(capitalAlloc?.refundReceived ?? 0))}
                  </span>
                </span>
                <span className="text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                  Pending {maskFinancialValue(formatINR(capitalAlloc?.refundPending ?? 0))}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Block 2: Capital Allocation Card (Desktop / Tablet) */}
        <div className="hidden md:block lg:col-span-7">
          <Card className="h-full flex flex-col justify-between">
            <CardContent className="p-6 space-y-5">
              <div>
                <h3 className="text-base font-bold text-slate-900">Capital allocation</h3>
                <p className="text-xs text-slate-500">
                  Applied vs funded vs allotted across your portfolio
                </p>
              </div>

              {capitalAllocLoading ? (
                <CardSkeleton lines={4} />
              ) : (
                <>
                  {/* 2x2 Stats Grid */}
                  <div className="grid grid-cols-2 gap-y-5 gap-x-6">
                    <div>
                      <div className="text-xs text-slate-500 font-medium">Applied capital</div>
                      <div className="text-2xl font-bold text-slate-900 mt-0.5">
                        {maskFinancialValue(formatINR(capitalAlloc?.appliedCapital ?? 0))}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {capitalAlloc?.totalApplications ?? 0}{' '}
                        {capitalAlloc?.totalApplications === 1 ? 'application' : 'applications'}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-500 font-medium">Actual funded</div>
                      <div className="text-2xl font-bold text-slate-900 mt-0.5">
                        {maskFinancialValue(formatINR(capitalAlloc?.actualFunded ?? 0))}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {hideFinancials
                          ? `${HIDDEN_PERCENT} of applied amount`
                          : `${capitalAlloc?.fundedPercentage ?? 0}% of applied amount`}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-500 font-medium">Allotted capital</div>
                      <div className="text-2xl font-bold text-slate-900 mt-0.5">
                        {maskFinancialValue(formatINR(capitalAlloc?.allottedCapital ?? 0))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-500 font-medium">Total refunds</div>
                      <div className="text-2xl font-bold text-slate-900 mt-0.5">
                        {maskFinancialValue(formatINR(capitalAlloc?.totalRefunds ?? 0))}
                      </div>
                    </div>
                  </div>

                  {/* Bottom pill callout banner */}
                  <div className="bg-slate-50 border border-slate-200/70 rounded-lg px-4 py-2.5 flex items-center justify-between text-xs">
                    <div className="text-slate-700 font-medium">
                      Received{' '}
                      <span className="font-semibold text-slate-900">
                        {maskFinancialValue(formatINR(capitalAlloc?.refundReceived ?? 0))}
                      </span>
                    </div>
                    <div className="text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      Pending {maskFinancialValue(formatINR(capitalAlloc?.refundPending ?? 0))}
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Second Row: Block 3 (Return Waterfall) & Block 4 (Application Status) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5">
        {/* Block 3: Return Waterfall */}
        <div className="lg:col-span-7">
          <Card className="h-full">
            <CardContent className="p-4 sm:p-6 space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">Return waterfall</h3>
                <span className="md:hidden text-xs">
                  <span className="font-medium text-slate-500">Net </span>
                  <span
                    className={`font-bold ${
                      hideFinancials
                        ? 'text-slate-500'
                        : (waterfall?.netProfit ?? 0) < 0
                          ? 'text-rose-600'
                          : 'text-[#0e4b3e]'
                    }`}
                  >
                    {maskFinancialValue(formatINR(waterfall?.netProfit ?? 0))}
                  </span>
                </span>
              </div>

              {waterfallLoading ? (
                <CardSkeleton lines={3} />
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-0.5 sm:pt-1">
                    <div>
                      <div className="text-[11px] sm:text-xs text-slate-500 font-medium truncate">
                        Gross rev.
                      </div>
                      <div className="text-sm sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1 truncate">
                        {maskFinancialValue(formatINR(waterfall?.grossRevenue ?? 0))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] sm:text-xs text-slate-500 font-medium truncate">
                        Gross profit
                      </div>
                      <div className="text-sm sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1 truncate">
                        {maskFinancialValue(formatINR(waterfall?.grossProfit ?? 0))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] sm:text-xs text-slate-500 font-medium truncate">
                        Commissions
                      </div>
                      <div className="text-sm sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1 truncate">
                        {maskFinancialValue(formatINR(waterfall?.commissions ?? 0))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 text-[11px] sm:text-xs text-slate-500 border-t border-slate-100">
                    {maskFinancialValue(formatINR(waterfall?.grossProfit ?? 0))} gross profit –{' '}
                    {maskFinancialValue(formatINR(waterfall?.commissions ?? 0))} commissions ={' '}
                    <span className="font-semibold text-slate-700">
                      {maskFinancialValue(formatINR(waterfall?.netProfit ?? 0))} net profit
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Block 4: Application Status */}
        <div className="lg:col-span-5">
          <Card className="h-full">
            <CardContent className="p-4 sm:p-6 space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">Application status</h3>
                <span className="md:hidden text-xs font-medium text-slate-500">
                  {totalAppsCount} total
                </span>
              </div>

              {appStatusLoading ? (
                <CardSkeleton lines={3} />
              ) : (
                <>
                  {/* Progress Multi-Bar */}
                  <div className="w-full h-2.5 sm:h-3 bg-slate-100 rounded-full overflow-hidden flex">
                    <div
                      style={{ width: pctFor(appStatus?.pending ?? 0) }}
                      className="bg-amber-400"
                      title={`Pending: ${appStatus?.pending ?? 0}`}
                    />
                    <div
                      style={{ width: pctFor(appStatus?.allotted ?? 0) }}
                      className="bg-[#0e4b3e]"
                      title={`Allotted: ${appStatus?.allotted ?? 0}`}
                    />
                    <div
                      style={{ width: pctFor(appStatus?.partiallyAllotted ?? 0) }}
                      className="bg-emerald-400"
                      title={`Partial: ${appStatus?.partiallyAllotted ?? 0}`}
                    />
                    <div
                      style={{ width: pctFor(appStatus?.notAllotted ?? 0) }}
                      className="bg-slate-300"
                      title={`Not allotted: ${appStatus?.notAllotted ?? 0}`}
                    />
                  </div>

                  {/* Counts Grid */}
                  <div className="grid grid-cols-2 gap-y-1.5 sm:gap-y-2 gap-x-4 pt-0.5 sm:pt-1 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        <span className="text-slate-600 font-medium">Pending</span>
                      </div>
                      <span className="font-bold text-slate-900">{appStatus?.pending ?? 0}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        <span className="text-slate-600 font-medium">Partial</span>
                      </div>
                      <span className="font-bold text-slate-900">
                        {appStatus?.partiallyAllotted ?? 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#0e4b3e]" />
                        <span className="text-slate-600 font-medium">Allotted</span>
                      </div>
                      <span className="font-bold text-slate-900">{appStatus?.allotted ?? 0}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-slate-300" />
                        <span className="text-slate-600 font-medium">Not allotted</span>
                      </div>
                      <span className="font-bold text-slate-900">
                        {appStatus?.notAllotted ?? 0}
                      </span>
                    </div>
                  </div>

                  <div className="hidden md:block pt-2 text-xs text-slate-400 border-t border-slate-100">
                    {totalAppsCount} {totalAppsCount === 1 ? 'application' : 'applications'} across
                    your portfolio
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Third Row: Block 5 (Performance by IPO) & Block 6 (Performance by Demat Account) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5">
        {/* Block 5: Performance by IPO */}
        <div className="lg:col-span-7">
          <Card className="h-full flex flex-col justify-between">
            <CardContent className="p-4 sm:p-6 space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">Performance by IPO</h3>
                  <p className="text-xs text-slate-500">Allotted capital & realized net returns</p>
                </div>
                <span
                  className={`md:hidden font-bold text-xs ${
                    hideFinancials
                      ? 'text-slate-500'
                      : ipoPortfolioTotalNet < 0
                        ? 'text-rose-600'
                        : 'text-[#0e4b3e]'
                  }`}
                >
                  {maskFinancialValue(formatINR(ipoPortfolioTotalNet))}
                </span>
              </div>

              {ipoLoading ? (
                <CardSkeleton lines={4} />
              ) : displayedIpoRows.length === 0 ? (
                <div className="py-6 sm:py-8 text-center text-xs text-slate-400">
                  No IPO performance records available yet.
                </div>
              ) : (
                <>
                  {/* Mobile Compact Grouped List */}
                  <div className="md:hidden divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                    {displayedIpoRows.map((row) => (
                      <Link
                        key={row.ipoId}
                        to={`/ipos/${row.ipoId}`}
                        className="block px-3.5 py-2.5 space-y-1 active:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {row.companyName}
                          </span>
                          <span
                            className={`shrink-0 text-[11px] font-semibold ${
                              hideFinancials
                                ? 'text-slate-400'
                                : row.roiPercentage < 0
                                  ? 'text-rose-600'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {hideFinancials ? `${HIDDEN_PERCENT} ROI` : `${row.roiPercentage.toFixed(2)}% ROI`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-500">
                            Allotted {maskFinancialValue(formatINR(row.allottedAmount))}
                          </span>
                          <span>
                            <span className="font-medium text-slate-500">Net </span>
                            <span
                              className={`font-semibold ${
                                hideFinancials
                                  ? 'text-slate-500'
                                  : row.netProfit < 0
                                    ? 'text-rose-600'
                                    : 'text-emerald-700'
                              }`}
                            >
                              {maskFinancialValue(formatINR(row.netProfit))}
                            </span>
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-slate-500">
                        <th className="pb-2.5 font-semibold">IPO</th>
                        <th className="pb-2.5 font-semibold">Allotted</th>
                        <th className="pb-2.5 font-semibold">Net profit</th>
                        <th className="pb-2.5 font-semibold text-right">ROI</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {displayedIpoRows.map((row) => (
                        <tr key={row.ipoId} className="hover:bg-slate-50/60">
                          <td className="py-2.5 font-medium text-slate-900">
                            <Link
                              to={`/ipos/${row.ipoId}`}
                              className="hover:text-[#0e4b3e] transition-colors"
                            >
                              {row.companyName}
                            </Link>
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {maskFinancialValue(formatINR(row.allottedAmount))}
                          </td>
                          <td
                            className={`py-2.5 font-medium ${
                              hideFinancials
                                ? 'text-slate-500'
                                : row.netProfit < 0
                                  ? 'text-rose-600'
                                  : 'text-slate-900'
                            }`}
                          >
                            {maskFinancialValue(formatINR(row.netProfit))}
                          </td>
                          <td
                            className={`py-2.5 text-right font-semibold ${
                              hideFinancials
                                ? 'text-slate-400'
                                : row.roiPercentage < 0
                                  ? 'text-rose-600'
                                  : 'text-emerald-800'
                            }`}
                          >
                            {hideFinancials ? HIDDEN_PERCENT : `${row.roiPercentage.toFixed(2)}%`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">Portfolio total</span>
                <span
                  className={`font-bold text-sm ${
                    hideFinancials
                      ? 'text-slate-500'
                      : ipoPortfolioTotalNet < 0
                        ? 'text-rose-600'
                        : 'text-[#0e4b3e]'
                  }`}
                >
                  {maskFinancialValue(formatINR(ipoPortfolioTotalNet))}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Block 6: Performance by Demat Account */}
        <div className="lg:col-span-5">
          <Card className="h-full flex flex-col justify-between">
            <CardContent className="p-4 sm:p-6 space-y-3 sm:space-y-4">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">Performance by Demat account</h3>
                <p className="text-xs text-slate-500">
                  {displayedDemats.useProfitMetric
                    ? 'Net profit after commission'
                    : 'Allotted & applied capital by account'}
                </p>
              </div>

              {dematLoading ? (
                <CardSkeleton lines={4} />
              ) : displayedDemats.items.length === 0 ? (
                <div className="py-6 sm:py-8 text-center text-xs text-slate-400">
                  No Demat account performance records yet.
                </div>
              ) : (
                <div className="space-y-3 sm:space-y-4 pt-0.5 sm:pt-1">
                  {displayedDemats.items.map((item) => {
                    const displayValue = displayedDemats.useProfitMetric
                      ? item.netProfit
                      : item.allottedAmount || item.appliedAmount;
                    const barWidthPct = Math.min(
                      100,
                      Math.max(0, (Math.max(0, displayValue) / displayedDemats.maxVal) * 100),
                    );
                    return (
                      <div key={item.dematAccountId}>
                        <div className="flex items-center justify-between text-xs mb-1 gap-2">
                          <Link
                            to={`/demat-accounts/${item.dematAccountId}`}
                            className="font-semibold text-slate-800 hover:text-[#0e4b3e] truncate"
                          >
                            {item.holderName} · {item.holderType}
                          </Link>
                          <span
                            className={`font-bold flex-shrink-0 ${
                              hideFinancials
                                ? 'text-slate-500'
                                : displayValue < 0
                                  ? 'text-rose-600'
                                  : 'text-slate-900'
                            }`}
                          >
                            {maskFinancialValue(formatINR(displayValue))}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              hideFinancials
                                ? 'bg-slate-300'
                                : displayValue < 0
                                  ? 'bg-rose-500'
                                  : 'bg-[#0e4b3e]'
                            }`}
                            style={{
                              width: hideFinancials ? '0%' : `${barWidthPct.toFixed(1)}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-3 text-[11px] text-slate-400 border-t border-slate-100">
                Ownership labels reflect holder identity, not bank balances.
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Fourth Row: Block 7 (Recent Applications) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5">
        <div className="lg:col-span-12">
          <Card className="h-full">
            <CardContent className="p-4 sm:p-6 space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">Recent applications</h3>
                  <p className="text-xs text-slate-500">Latest application activity and next actions</p>
                </div>
                <Link
                  to="/applications"
                  className="text-xs font-semibold text-[#0e4b3e] hover:underline shrink-0"
                >
                  View all
                </Link>
              </div>

              {recentLoading ? (
                <CardSkeleton lines={4} />
              ) : recentApps.length === 0 ? (
                <div className="py-6 sm:py-8 text-center text-xs text-slate-400">
                  No applications recorded yet.
                </div>
              ) : (
                <>
                  {/* Mobile Compact Grouped List */}
                  <div className="md:hidden divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                    {recentApps.map((item) => (
                      <div key={item.id} className="px-3.5 py-2.5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => void handleOpenApplication(item.id)}
                            className="text-xs font-semibold text-slate-900 hover:text-[#0e4b3e] text-left truncate"
                          >
                            {item.ipoName}
                          </button>
                          <span
                            className={`shrink-0 inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold border ${getStatusBadgeClasses(item.displayStatus)}`}
                          >
                            {item.displayStatus}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-500 truncate">
                            {item.holderName} · {formatINR(item.appliedAmount)}
                          </span>
                          {item.nextStepAction === 'CHECK_ALLOTMENT' ||
                          item.nextStepAction === 'RECORD_SALE' ||
                          item.nextStepAction === 'SETTLE' ? (
                            <button
                              type="button"
                              onClick={() =>
                                item.nextStepAction === 'CHECK_ALLOTMENT'
                                  ? navigate(`/ipos/${item.ipoId}`)
                                  : void handleOpenApplication(item.id)
                              }
                              className="shrink-0 font-semibold text-[#0e4b3e]"
                            >
                              {item.nextStep} →
                            </button>
                          ) : item.nextStepAction === 'VIEW_IPO' ? (
                            <Link
                              to={`/ipos/${item.ipoId}`}
                              className="shrink-0 font-medium text-slate-600"
                            >
                              {item.nextStep}
                            </Link>
                          ) : (
                            <span className="shrink-0 text-slate-500">{item.nextStep}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-slate-500">
                        <th className="pb-2.5 font-semibold">IPO / holder</th>
                        <th className="pb-2.5 font-semibold">Applied</th>
                        <th className="pb-2.5 font-semibold">Status</th>
                        <th className="pb-2.5 font-semibold text-right">Next step</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentApps.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/60">
                          <td className="py-3 font-semibold text-slate-900">
                            <button
                              type="button"
                              onClick={() => void handleOpenApplication(item.id)}
                              className="text-left hover:text-[#0e4b3e] transition-colors"
                            >
                              {item.ipoName} · {item.holderName}
                            </button>
                          </td>
                          <td className="py-3 text-slate-700 font-medium">
                            {formatINR(item.appliedAmount)}
                          </td>
                          <td className="py-3">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${getStatusBadgeClasses(item.displayStatus)}`}
                            >
                              {item.displayStatus}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            {item.nextStepAction === 'CHECK_ALLOTMENT' ||
                            item.nextStepAction === 'RECORD_SALE' ||
                            item.nextStepAction === 'SETTLE' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  item.nextStepAction === 'CHECK_ALLOTMENT'
                                    ? navigate(`/ipos/${item.ipoId}`)
                                    : void handleOpenApplication(item.id)
                                }
                                className="font-semibold text-[#0e4b3e] hover:underline"
                              >
                                {item.nextStep}
                              </button>
                            ) : item.nextStepAction === 'VIEW_IPO' ? (
                              <Link
                                to={`/ipos/${item.ipoId}`}
                                className="font-medium text-slate-600 hover:text-[#0e4b3e]"
                              >
                                {item.nextStep}
                              </Link>
                            ) : (
                              <span className="text-slate-600">{item.nextStep}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ApplicationDetailModal
        application={selectedApp}
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedApp(null);
        }}
        onAllotmentUpdated={() => {
          loadDashboardBlocks();
        }}
      />
    </div>
  );
};

export default DashboardPage;
