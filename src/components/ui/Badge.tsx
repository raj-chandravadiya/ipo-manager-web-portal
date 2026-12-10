import React from 'react';
import { cn } from '@/utils/cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'green' | 'amber' | 'slate' | 'blue' | 'red' | 'brand';
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  className,
  variant = 'slate',
  size = 'md',
  ...props
}) => {
  const variants = {
    green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    blue: 'bg-blue-50 text-blue-800 border-blue-200',
    red: 'bg-red-50 text-red-800 border-red-200',
    brand: 'bg-forest-100 text-forest-800 border-forest-200',
  };

  const sizes = {
    sm: 'text-[11px] px-2 py-0.5 rounded font-medium border',
    md: 'text-xs px-2.5 py-0.5 rounded-full font-medium border',
  };

  return (
    <span
      className={cn('inline-flex items-center gap-1 font-medium transition-colors', variants[variant], sizes[size], className)}
      {...props}
    >
      {children}
    </span>
  );
};

export function getStatusBadge(status: string | null | undefined) {
  if (!status) return null;
  const s = status.toUpperCase();

  if (s === 'ALLOTTED' || s === 'OPEN' || s === 'SETTLED' || s === 'RECEIVED') {
    return <Badge variant="green">{status}</Badge>;
  }
  if (s.includes('PENDING') || s === 'PARTIALLY_ALLOTTED' || s === 'PARTIALLY ALLOTTED') {
    return <Badge variant="amber">{status}</Badge>;
  }
  if (s === 'CLOSED' || s === 'NOT_ALLOTTED' || s === 'NOT ALLOTTED' || s === 'NONE DUE' || s === 'NOT REQUIRED' || s === 'NOT APPLICABLE') {
    return <Badge variant="slate">{status}</Badge>;
  }
  if (s === 'LISTED' || s === 'UPCOMING') {
    return <Badge variant="blue">{status}</Badge>;
  }
  return <Badge variant="slate">{status}</Badge>;
}

export function getApplicationStatusVariant(
  code?: string,
): 'green' | 'amber' | 'slate' | 'blue' | 'red' {
  switch ((code || '').toUpperCase()) {
    case 'SETTLED':
      return 'green';
    case 'LISTED':
      return 'blue';
    case 'ALLOTMENT':
    case 'ALLOTTED':
    case 'PARTIALLY_ALLOTTED':
      return 'amber';
    case 'NOT_ALLOTTED':
      return 'red';
    case 'CLOSED':
      return 'slate';
    default:
      return 'blue';
  }
}
