import React from 'react';

export const PageSkeleton: React.FC = () => {
  return (
    <div className="space-y-5 sm:space-y-6 animate-pulse" aria-busy="true" aria-label="Loading page">
      {/* Page Header Skeleton */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="h-6 sm:h-7 w-40 sm:w-52 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-3.5 w-60 sm:w-80 rounded bg-slate-200/80 dark:bg-slate-800/70" />
        </div>
        <div className="h-9 w-9 sm:w-32 rounded-lg bg-slate-200 dark:bg-slate-800 shrink-0" />
      </div>

      {/* Top KPI Grid Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200/90 bg-white p-4 space-y-2.5 shadow-2xs"
          >
            <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-6 w-28 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-2.5 w-16 rounded bg-slate-100 dark:bg-slate-800/60" />
          </div>
        ))}
      </div>

      {/* Main Content Card / List Skeleton */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="h-9 flex-1 rounded-lg bg-slate-100 dark:bg-slate-800/80" />
          <div className="h-9 w-full sm:w-44 rounded-lg bg-slate-100 dark:bg-slate-800/80" />
        </div>

        <div className="flex gap-3 border-b border-slate-100 pb-2.5">
          {[0, 1, 2, 3].map((tab) => (
            <div key={tab} className="h-4 w-16 sm:w-20 rounded bg-slate-200/80 dark:bg-slate-800" />
          ))}
        </div>

        <div className="space-y-3 pt-1">
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="rounded-xl border border-slate-200/70 p-3.5 sm:p-4 flex items-center justify-between gap-4"
            >
              <div className="space-y-2 flex-1 min-w-0">
                <div className="h-4 w-40 sm:w-56 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-28 sm:w-44 rounded bg-slate-100 dark:bg-slate-800/70" />
              </div>
              <div className="space-y-2 text-right shrink-0">
                <div className="h-4 w-20 rounded bg-slate-200 dark:bg-slate-800 ml-auto" />
                <div className="h-3 w-14 rounded bg-slate-100 dark:bg-slate-800/70 ml-auto" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AuthPageSkeleton: React.FC = () => {
  return (
    <div
      className="min-h-[100dvh] w-full flex bg-surface-ground animate-pulse"
      aria-busy="true"
      aria-label="Loading authentication page"
    >
      <div className="hidden lg:flex lg:w-1/2 bg-[#06261f] p-12 flex-col justify-between">
        <div className="h-8 w-36 rounded-lg bg-emerald-800/50" />
        <div className="space-y-4">
          <div className="h-9 w-72 rounded-lg bg-emerald-800/50" />
          <div className="h-4 w-80 rounded bg-emerald-800/40" />
          <div className="h-40 w-full rounded-2xl bg-emerald-900/50 mt-6" />
        </div>
        <div className="h-4 w-48 rounded bg-emerald-800/40" />
      </div>

      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-10">
        <div className="max-w-md w-full space-y-5">
          <div className="h-8 w-44 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-64 rounded bg-slate-200/80 dark:bg-slate-800/70" />
          <div className="space-y-4 pt-2">
            <div className="h-11 w-full rounded-lg bg-slate-200/80 dark:bg-slate-800" />
            <div className="h-11 w-full rounded-lg bg-slate-200/80 dark:bg-slate-800" />
            <div className="h-11 w-36 rounded-lg bg-slate-300 dark:bg-slate-700" />
          </div>
        </div>
      </div>
    </div>
  );
};
