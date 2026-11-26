import React from 'react';
import { cn } from '@/utils/cn';

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  variant?: 'default' | 'highlight';
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtitle,
  icon,
  className,
  variant = 'default',
}) => {
  return (
    <div
      className={cn(
        'rounded-xl border p-4 sm:p-5 transition-all duration-150',
        variant === 'highlight'
          ? 'bg-forest-900 text-white border-forest-800'
          : 'bg-white border-slate-200/90 text-slate-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)]',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'text-xs font-semibold tracking-wider uppercase',
            variant === 'highlight' ? 'text-forest-200' : 'text-slate-500'
          )}
        >
          {label}
        </span>
        {icon && (
          <div className={variant === 'highlight' ? 'text-forest-300' : 'text-slate-400'}>
            {icon}
          </div>
        )}
      </div>
      <div
        className={cn(
          'text-2xl sm:text-3xl font-bold mt-2 tracking-tight',
          variant === 'highlight' ? 'text-white' : 'text-slate-900'
        )}
      >
        {value}
      </div>
      {subtitle && (
        <div
          className={cn(
            'text-xs mt-1.5 truncate',
            variant === 'highlight' ? 'text-forest-300' : 'text-slate-400'
          )}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
};
