import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { AlertCircle, ArrowRight, CheckCircle2, TrendingUp, Sparkles, Clock, ExternalLink } from 'lucide-react';
import { formatINR } from '@/utils/formatters';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedFilter, setSelectedFilter] = useState<'summary' | 'alltime' | 'cohort'>('summary');

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="Your portfolio, at a glance"
        description="A clear view of capital, returns and the work that needs your attention."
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

      {/* Snapshot sub-bar & filter chips */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs border-b border-slate-200/70 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedFilter('summary')}
            className={`px-3 py-1 rounded-full font-semibold transition-colors ${
              selectedFilter === 'summary'
                ? 'bg-[#e8f5ee] text-[#0e4b3e] border border-emerald-200'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Portfolio summary
          </button>
          <button
            type="button"
            onClick={() => setSelectedFilter('alltime')}
            className={`px-3 py-1 rounded-full font-medium transition-colors ${
              selectedFilter === 'alltime'
                ? 'bg-[#e8f5ee] text-[#0e4b3e] border border-emerald-200'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All time
          </button>
          <button
            type="button"
            onClick={() => setSelectedFilter('cohort')}
            className={`px-3 py-1 rounded-full font-medium transition-colors ${
              selectedFilter === 'cohort'
                ? 'bg-[#e8f5ee] text-[#0e4b3e] border border-emerald-200'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Historical cohort
          </button>
        </div>

        <div className="text-slate-500 font-medium">
          Snapshot · 06 Oct 2026, 10:35 IST
        </div>
      </div>

      {/* Top Row: Net Realized Profit (Dark Card) & Capital Allocation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Dark Hero Card: NET REALIZED PROFIT */}
        <div className="lg:col-span-5 bg-[#06261f] text-white p-6 rounded-xl flex flex-col justify-between shadow-sm relative overflow-hidden border border-[#0d3f34]">
          <div className="relative z-10 space-y-2">
            <div className="text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
              NET REALIZED PROFIT
            </div>
            <div className="text-4xl font-extrabold tracking-tight text-white">
              ₹44,625
            </div>
            <div className="flex items-center gap-2 pt-1">
              <span className="inline-block bg-[#0e4b3e] text-emerald-300 text-xs font-bold px-2 py-0.5 rounded border border-emerald-500/30">
                42.50% ROI
              </span>
              <span className="text-xs text-emerald-100/70">
                on ₹1,05,000 allotted capital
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
              {/* Shaded Area */}
              <path
                d="M 0,52 Q 40,48 70,42 T 130,44 T 180,32 T 230,28 T 270,20 L 300,16 L 300,60 L 0,60 Z"
                fill="url(#profitGrad)"
              />
              {/* Crisp Stroke Line */}
              <path
                d="M 0,52 Q 40,48 70,42 T 130,44 T 180,32 T 230,28 T 270,20 L 300,16"
                fill="none"
                stroke="#34d399"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* Highlight dot on current */}
              <circle cx="300" cy="16" r="3.5" fill="#34d399" />
            </svg>
            <div className="flex items-center justify-between text-[11px] text-emerald-200/60 pt-2 font-medium">
              <span>Jul 2026</span>
              <span>Sep 2026 · realized cohort</span>
            </div>
          </div>
        </div>

        {/* Capital Allocation Card */}
        <div className="lg:col-span-7">
          <Card className="h-full flex flex-col justify-between">
            <CardContent className="p-6 space-y-5">
              <div>
                <h3 className="text-base font-bold text-slate-900">Capital allocation</h3>
                <p className="text-xs text-slate-500">
                  Applied vs funded vs allotted — documented sample summary
                </p>
              </div>

              {/* 2x2 Stats Grid */}
              <div className="grid grid-cols-2 gap-y-5 gap-x-6">
                <div>
                  <div className="text-xs text-slate-500 font-medium">Applied capital</div>
                  <div className="text-2xl font-bold text-slate-900 mt-0.5">₹1,80,000</div>
                  <div className="text-xs text-slate-400 mt-0.5">12 applications</div>
                </div>

                <div>
                  <div className="text-xs text-slate-500 font-medium">Actual funded</div>
                  <div className="text-2xl font-bold text-slate-900 mt-0.5">₹1,80,000</div>
                  <div className="text-xs text-slate-400 mt-0.5">100% of applied amount</div>
                </div>

                <div>
                  <div className="text-xs text-slate-500 font-medium">Allotted capital</div>
                  <div className="text-2xl font-bold text-slate-900 mt-0.5">₹1,05,000</div>
                </div>

                <div>
                  <div className="text-xs text-slate-500 font-medium">Total refunds</div>
                  <div className="text-2xl font-bold text-slate-900 mt-0.5">₹75,000</div>
                </div>
              </div>

              {/* Bottom pill callout banner */}
              <div className="bg-slate-50 border border-slate-200/70 rounded-lg px-4 py-2.5 flex items-center justify-between text-xs">
                <div className="text-slate-700 font-medium">
                  Received <span className="font-semibold text-slate-900">₹60,000</span>
                </div>
                <div className="text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                  Pending ₹15,000
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Second Row: Return Waterfall & Application Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Return Waterfall */}
        <div className="lg:col-span-7">
          <Card className="h-full">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Return waterfall</h3>
              
              <div className="grid grid-cols-3 gap-4 pt-1">
                <div>
                  <div className="text-xs text-slate-500 font-medium">Gross revenue</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">₹1,57,500</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 font-medium">Gross profit</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">₹52,500</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 font-medium">Commissions</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">₹7,875</div>
                </div>
              </div>

              <div className="pt-2 text-xs text-slate-500 border-t border-slate-100">
                ₹52,500 gross profit – ₹7,875 commissions = <span className="font-semibold text-slate-700">₹44,625 net profit</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Application Status */}
        <div className="lg:col-span-5">
          <Card className="h-full">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Application status</h3>

              {/* Progress Multi-Bar */}
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
                <div style={{ width: '16.6%' }} className="bg-amber-400" title="Pending: 2" />
                <div style={{ width: '50%' }} className="bg-[#0e4b3e]" title="Allotted: 6" />
                <div style={{ width: '8.3%' }} className="bg-emerald-400" title="Partial: 1" />
                <div style={{ width: '25%' }} className="bg-slate-300" title="Not allotted: 3" />
              </div>

              {/* Counts Grid */}
              <div className="grid grid-cols-2 gap-y-2 gap-x-4 pt-1 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <span className="text-slate-600 font-medium">Pending</span>
                  </div>
                  <span className="font-bold text-slate-900">2</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="text-slate-600 font-medium">Partial</span>
                  </div>
                  <span className="font-bold text-slate-900">1</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#0e4b3e]" />
                    <span className="text-slate-600 font-medium">Allotted</span>
                  </div>
                  <span className="font-bold text-slate-900">6</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-slate-300" />
                    <span className="text-slate-600 font-medium">Not allotted</span>
                  </div>
                  <span className="font-bold text-slate-900">3</span>
                </div>
              </div>

              <div className="pt-2 text-xs text-slate-400 border-t border-slate-100">
                12 applications across the summary cohort
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Third Row: Performance by IPO & Performance by Demat Account */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Performance by IPO */}
        <div className="lg:col-span-7">
          <Card className="h-full flex flex-col justify-between">
            <CardContent className="p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Performance by IPO</h3>
                <p className="text-xs text-slate-500">Realized returns · historical summary cohort</p>
              </div>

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
                    <tr>
                      <td className="py-2.5 font-medium text-slate-900">Aruna Industries</td>
                      <td className="py-2.5 text-slate-600">₹45,000</td>
                      <td className="py-2.5 text-slate-900 font-medium">₹19,125</td>
                      <td className="py-2.5 text-right font-semibold text-emerald-800">42.50%</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium text-slate-900">Meridian Systems</td>
                      <td className="py-2.5 text-slate-600">₹30,000</td>
                      <td className="py-2.5 text-slate-900 font-medium">₹12,750</td>
                      <td className="py-2.5 text-right font-semibold text-emerald-800">42.50%</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium text-slate-900">Veda Consumer</td>
                      <td className="py-2.5 text-slate-600">₹30,000</td>
                      <td className="py-2.5 text-slate-900 font-medium">₹12,750</td>
                      <td className="py-2.5 text-right font-semibold text-emerald-800">42.50%</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">Portfolio total</span>
                <span className="font-bold text-[#0e4b3e] text-sm">₹44,625</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Performance by Demat Account */}
        <div className="lg:col-span-5">
          <Card className="h-full flex flex-col justify-between">
            <CardContent className="p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Performance by Demat account</h3>
                <p className="text-xs text-slate-500">Net profit after commission</p>
              </div>

              <div className="space-y-4 pt-1">
                {/* Rajesh Kumar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800">Rajesh Kumar · Self</span>
                    <span className="font-bold text-slate-900">₹19,125</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#0e4b3e] rounded-full" style={{ width: '100%' }} />
                  </div>
                </div>

                {/* Pooja Sharma */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800">Pooja Sharma · Family / friend</span>
                    <span className="font-bold text-slate-900">₹12,750</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#0e4b3e] rounded-full" style={{ width: '66.7%' }} />
                  </div>
                </div>

                {/* Amit Mehta */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800">Amit Mehta · Third party</span>
                    <span className="font-bold text-slate-900">₹12,750</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#0e4b3e] rounded-full" style={{ width: '66.7%' }} />
                  </div>
                </div>
              </div>

              <div className="pt-3 text-[11px] text-slate-400 border-t border-slate-100">
                Ownership labels reflect holder identity, not bank balances.
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Fourth Row: Recent applications & Needs your attention */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Applications Table */}
        <div className="lg:col-span-7">
          <Card className="h-full">
            <CardContent className="p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Recent applications</h3>
                <p className="text-xs text-slate-500">
                  Separate lifecycle examples · not included in the summary cohort
                </p>
              </div>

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
                    <tr>
                      <td className="py-3 font-semibold text-slate-900">
                        <Link to="/applications/1" className="hover:text-[#0e4b3e]">
                          SS Retail · Rajesh Kumar
                        </Link>
                      </td>
                      <td className="py-3 text-slate-700 font-medium">₹15,000</td>
                      <td className="py-3">
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Allotted
                        </span>
                      </td>
                      <td className="py-3 text-right text-slate-600">
                        Listing 08 Oct
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 font-semibold text-slate-900">
                        <Link to="/applications/2" className="hover:text-[#0e4b3e]">
                          SS Retail · Pooja Sharma
                        </Link>
                      </td>
                      <td className="py-3 text-slate-700 font-medium">₹30,000</td>
                      <td className="py-3">
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          Partially allotted
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          to="/applications/2/refund"
                          className="font-semibold text-[#0e4b3e] hover:underline"
                        >
                          Record ₹15,000 refund
                        </Link>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 font-semibold text-slate-900">
                        <Link to="/applications/3" className="hover:text-[#0e4b3e]">
                          Nivara Energy · Amit Mehta
                        </Link>
                      </td>
                      <td className="py-3 text-slate-700 font-medium">₹15,000</td>
                      <td className="py-3">
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          Pending
                        </span>
                      </td>
                      <td className="py-3 text-right text-slate-600">
                        Await allotment
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Needs Your Attention */}
        <div className="lg:col-span-5">
          <Card className="h-full flex flex-col justify-between">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Needs your attention</h3>

              {/* Pending Refund Banner */}
              <div className="bg-amber-50/70 border border-amber-200/80 rounded-lg p-3.5 flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <div className="font-semibold text-amber-900">₹15,000 refund pending</div>
                  <div className="text-amber-800">
                    Pooja Sharma · SS Retail.{' '}
                    <Link to="/applications/2/refund" className="underline hover:text-amber-950 font-medium">
                      Confirm when capital is unblocked.
                    </Link>
                  </div>
                </div>
              </div>

              {/* Action List */}
              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-700 font-medium">SS Retail allotment declared</span>
                  <Link
                    to="/applications/allotment"
                    className="font-semibold text-slate-900 hover:text-[#0e4b3e] inline-flex items-center gap-1"
                  >
                    <span>Verify</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-700 font-medium">2 pending applications</span>
                  <Link
                    to="/applications"
                    className="font-semibold text-slate-900 hover:text-[#0e4b3e] inline-flex items-center gap-1"
                  >
                    <span>Review</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="pt-2 text-[11px] text-slate-400 border-t border-slate-100">
                Sales are available only on or after listing. SS Retail is not sold as of 06 Oct 2026.
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
