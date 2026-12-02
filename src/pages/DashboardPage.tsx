import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ApplicationDetailModal } from '@/components/applications/ApplicationDetailModal';
import { formatINR } from '@/utils/formatters';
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
      case 'Closed':
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="Your portfolio, at a glance"
        description="A clear view of your IPO capital and returns."
        actions={
          <Button
            variant="primary"
            onClick={() => navigate('/applications/new')}
            className="flex items-center gap-2"
          >
            <span>+</span> New application
          </Button>
        }
      />

      {/* Top Row: Block 1 (Net Realized Profit) & Block 2 (Capital Allocation) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Block 1: Dark Hero Card - NET REALIZED PROFIT */}
        <div className="lg:col-span-5 bg-[#06261f] text-white p-6 rounded-xl flex flex-col justify-between shadow-sm relative overflow-hidden border border-[#0d3f34]">
          {netProfitLoading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-3 w-28 bg-emerald-800/70 rounded" />
              <div className="h-10 w-44 bg-emerald-800/70 rounded" />
              <div className="h-5 w-52 bg-emerald-800/70 rounded" />
              <div className="h-16 w-full bg-emerald-900/60 rounded mt-6" />
            </div>
          ) : (
            <>
              <div className="relative z-10 space-y-2">
                <div className="text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
                  NET REALIZED PROFIT
                </div>
                <div className="text-4xl font-extrabold tracking-tight text-white">
                  {formatINR(netProfit?.netRealizedProfit ?? 0)}
                </div>
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  <span className="inline-block bg-[#0e4b3e] text-emerald-300 text-xs font-bold px-2 py-0.5 rounded border border-emerald-500/30">
                    {(netProfit?.roiPercentage ?? 0).toFixed(2)}% ROI
                  </span>
                  <span className="text-xs text-emerald-100/70">
                    on{' '}
                    {formatINR(
                      (netProfit?.realizedAllottedCapital ?? 0) > 0
                        ? netProfit!.realizedAllottedCapital
                        : netProfit?.totalAllottedCapital ?? 0,
                    )}{' '}
                    allotted capital
                  </span>
                </div>
              </div>

              {/* Sparkline curve */}
              <div className="relative z-10 pt-8 pb-1">
                <svg
                  className="w-full h-16 overflow-visible"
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
                <div className="flex items-center justify-between text-[11px] text-emerald-200/60 pt-2 font-medium">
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

        {/* Block 2: Capital Allocation Card */}
        <div className="lg:col-span-7">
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
                        {formatINR(capitalAlloc?.appliedCapital ?? 0)}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {capitalAlloc?.totalApplications ?? 0}{' '}
                        {capitalAlloc?.totalApplications === 1 ? 'application' : 'applications'}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-500 font-medium">Actual funded</div>
                      <div className="text-2xl font-bold text-slate-900 mt-0.5">
                        {formatINR(capitalAlloc?.actualFunded ?? 0)}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {capitalAlloc?.fundedPercentage ?? 0}% of applied amount
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-500 font-medium">Allotted capital</div>
                      <div className="text-2xl font-bold text-slate-900 mt-0.5">
                        {formatINR(capitalAlloc?.allottedCapital ?? 0)}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-500 font-medium">Total refunds</div>
                      <div className="text-2xl font-bold text-slate-900 mt-0.5">
                        {formatINR(capitalAlloc?.totalRefunds ?? 0)}
                      </div>
                    </div>
                  </div>

                  {/* Bottom pill callout banner */}
                  <div className="bg-slate-50 border border-slate-200/70 rounded-lg px-4 py-2.5 flex items-center justify-between text-xs">
                    <div className="text-slate-700 font-medium">
                      Received{' '}
                      <span className="font-semibold text-slate-900">
                        {formatINR(capitalAlloc?.refundReceived ?? 0)}
                      </span>
                    </div>
                    <div className="text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      Pending {formatINR(capitalAlloc?.refundPending ?? 0)}
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Second Row: Block 3 (Return Waterfall) & Block 4 (Application Status) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Block 3: Return Waterfall */}
        <div className="lg:col-span-7">
          <Card className="h-full">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Return waterfall</h3>

              {waterfallLoading ? (
                <CardSkeleton lines={3} />
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-4 pt-1">
                    <div>
                      <div className="text-xs text-slate-500 font-medium">Gross revenue</div>
                      <div className="text-2xl font-bold text-slate-900 mt-1">
                        {formatINR(waterfall?.grossRevenue ?? 0)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 font-medium">Gross profit</div>
                      <div className="text-2xl font-bold text-slate-900 mt-1">
                        {formatINR(waterfall?.grossProfit ?? 0)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 font-medium">Commissions</div>
                      <div className="text-2xl font-bold text-slate-900 mt-1">
                        {formatINR(waterfall?.commissions ?? 0)}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 text-xs text-slate-500 border-t border-slate-100">
                    {formatINR(waterfall?.grossProfit ?? 0)} gross profit –{' '}
                    {formatINR(waterfall?.commissions ?? 0)} commissions ={' '}
                    <span className="font-semibold text-slate-700">
                      {formatINR(waterfall?.netProfit ?? 0)} net profit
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
            <CardContent className="p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Application status</h3>

              {appStatusLoading ? (
                <CardSkeleton lines={3} />
              ) : (
                <>
                  {/* Progress Multi-Bar */}
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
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
                  <div className="grid grid-cols-2 gap-y-2 gap-x-4 pt-1 text-xs">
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

                  <div className="pt-2 text-xs text-slate-400 border-t border-slate-100">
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Block 5: Performance by IPO */}
        <div className="lg:col-span-7">
          <Card className="h-full flex flex-col justify-between">
            <CardContent className="p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Performance by IPO</h3>
                <p className="text-xs text-slate-500">Allotted capital & realized net returns</p>
              </div>

              {ipoLoading ? (
                <CardSkeleton lines={4} />
              ) : displayedIpoRows.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No IPO performance records available yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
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
                          <td className="py-2.5 text-slate-600">{formatINR(row.allottedAmount)}</td>
                          <td
                            className={`py-2.5 font-medium ${
                              row.netProfit < 0 ? 'text-rose-600' : 'text-slate-900'
                            }`}
                          >
                            {formatINR(row.netProfit)}
                          </td>
                          <td
                            className={`py-2.5 text-right font-semibold ${
                              row.roiPercentage < 0 ? 'text-rose-600' : 'text-emerald-800'
                            }`}
                          >
                            {row.roiPercentage.toFixed(2)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">Portfolio total</span>
                <span
                  className={`font-bold text-sm ${
                    ipoPortfolioTotalNet < 0 ? 'text-rose-600' : 'text-[#0e4b3e]'
                  }`}
                >
                  {formatINR(ipoPortfolioTotalNet)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Block 6: Performance by Demat Account */}
        <div className="lg:col-span-5">
          <Card className="h-full flex flex-col justify-between">
            <CardContent className="p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Performance by Demat account</h3>
                <p className="text-xs text-slate-500">
                  {displayedDemats.useProfitMetric
                    ? 'Net profit after commission'
                    : 'Allotted & applied capital by account'}
                </p>
              </div>

              {dematLoading ? (
                <CardSkeleton lines={4} />
              ) : displayedDemats.items.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No Demat account performance records yet.
                </div>
              ) : (
                <div className="space-y-4 pt-1">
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
                              displayValue < 0 ? 'text-rose-600' : 'text-slate-900'
                            }`}
                          >
                            {formatINR(displayValue)}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              displayValue < 0 ? 'bg-rose-500' : 'bg-[#0e4b3e]'
                            }`}
                            style={{ width: `${barWidthPct.toFixed(1)}%` }}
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-12">
          <Card className="h-full">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Recent applications</h3>
                  <p className="text-xs text-slate-500">Latest application activity and next actions</p>
                </div>
                <Link
                  to="/applications"
                  className="text-xs font-semibold text-[#0e4b3e] hover:underline"
                >
                  View all
                </Link>
              </div>

              {recentLoading ? (
                <CardSkeleton lines={4} />
              ) : recentApps.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No applications recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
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
      />
    </div>
  );
};

export default DashboardPage;
