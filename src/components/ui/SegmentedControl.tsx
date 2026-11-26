import React from 'react';
import { cn } from '@/utils/cn';

export interface SegmentOption<T extends string | number> {
  value: T;
  label: React.ReactNode;
  badge?: React.ReactNode;
}

export interface SegmentedControlProps<T extends string | number> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: 'sm' | 'md';
  variant?: 'pill' | 'tabs' | 'cards';
}

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  className,
  size = 'md',
  variant = 'pill',
}: SegmentedControlProps<T>) {
  if (variant === 'tabs') {
    return (
      <div className={cn('flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200', className)}>
        {options.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onChange(opt.value)}
              className={cn(
                'px-4 py-2 text-sm font-medium transition-colors border-b-2 whitespace-nowrap',
                isSelected
                  ? 'border-forest-800 text-forest-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              )}
            >
              <span className="flex items-center gap-1.5">
                {opt.label}
                {opt.badge}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === 'cards') {
    return (
      <div className={cn('grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3', className)}>
        {options.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onChange(opt.value)}
              className={cn(
                'p-3.5 rounded-lg border text-left transition-all duration-150 flex items-center justify-between',
                isSelected
                  ? 'border-forest-700 bg-forest-50/60 ring-1 ring-forest-700 text-forest-950 font-medium'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/50'
              )}
            >
              <span className="text-sm">{opt.label}</span>
              {opt.badge}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg border border-slate-200/90 bg-white/60',
        className
      )}
    >
      {options.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'rounded-md font-medium transition-all duration-150 flex items-center gap-1.5 border whitespace-nowrap',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
              isSelected
                ? 'bg-forest-100 text-forest-900 border-forest-300 shadow-sm font-semibold'
                : 'bg-transparent text-slate-600 border-transparent hover:bg-slate-100/70 hover:text-slate-900'
            )}
          >
            <span>{opt.label}</span>
            {opt.badge}
          </button>
        );
      })}
    </div>
  );
}
