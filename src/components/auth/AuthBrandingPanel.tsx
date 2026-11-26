import React from 'react';
import { TrendingUp, ArrowRight } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export const AuthBrandingPanel: React.FC = () => {
  return (
    <div className="hidden lg:flex lg:w-1/2 bg-forest-950 text-white flex-col justify-between p-8 xl:p-12 relative overflow-hidden select-none">
      {/* Background ambient gradient */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-forest-800/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-900/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top brand header */}
      <div className="relative z-10">
        <NavLink to="/" className="inline-flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-sm">
            <TrendingUp className="w-5 h-5" />
          </div>
          <span className="font-bold text-xl text-white tracking-tight">IPO Manager</span>
        </NavLink>
      </div>

      {/* Middle hero & portfolio showcase */}
      <div className="relative z-10 max-w-lg my-auto py-8">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-400/90 mb-3 block">
          A PRECISION INVESTMENT WORKSPACE
        </span>
        <h1 className="text-4xl xl:text-5xl font-extrabold text-white tracking-tight leading-[1.15] mb-4">
          Every bid.<br />
          Every rupee.<br />
          In perspective.
        </h1>
        <p className="text-sm xl:text-base text-slate-300 leading-relaxed mb-8">
          Bring your accounts, applications and investment outcomes into one organized workspace.
        </p>

        {/* Illustrative Portfolio Card */}
        <div className="rounded-2xl border border-emerald-800/40 bg-gradient-to-b from-forest-900/90 to-forest-950/90 p-5 backdrop-blur-sm shadow-2xl">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-semibold tracking-wider uppercase text-[11px] text-emerald-200/80">
              ILLUSTRATIVE PORTFOLIO
            </span>
            <span className="px-2 py-0.5 rounded-full bg-forest-800/80 text-emerald-300 border border-emerald-700/50 text-[10px] font-medium">
              All time
            </span>
          </div>

          <div className="text-3xl font-bold text-white tracking-tight mb-1">
            ₹44,625
          </div>
          <div className="text-xs text-slate-300 mb-4">
            Net profit · <span className="text-emerald-400 font-semibold">42.50%</span> return on allotted capital
          </div>

          {/* Sparkline curve */}
          <div className="h-20 w-full mb-4">
            <svg className="w-full h-full overflow-visible" viewBox="0 0 300 80" preserveAspectRatio="none">
              <defs>
                <linearGradient id="curveGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              {/* Fill area */}
              <path
                d="M 0 65 Q 40 60 70 45 T 140 40 T 210 20 T 300 10 L 300 80 L 0 80 Z"
                fill="url(#curveGradient)"
              />
              {/* Line */}
              <path
                d="M 0 65 Q 40 60 70 45 T 140 40 T 210 20 T 300 10"
                fill="none"
                stroke="#34d399"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Workflow stages */}
          <div className="pt-3 border-t border-emerald-900/60 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              Accounts <ArrowRight className="w-3 h-3 text-emerald-500" /> Applications
            </span>
            <span className="flex items-center gap-1.5">
              Allotment <ArrowRight className="w-3 h-3 text-emerald-500" /> Settlement
            </span>
          </div>
        </div>
      </div>

      {/* Bottom disclaimer */}
      <div className="relative z-10 text-xs text-slate-400/80 leading-relaxed">
        Built for clarity, not investment recommendations.<br />
        Illustrative figures only. Market returns are not guaranteed.
      </div>
    </div>
  );
};

