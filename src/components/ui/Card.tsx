import React from 'react';
import { cn } from '@/utils/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({ children, className, ...props }) => {
  return (
    <div
      className={cn(
        'bg-white rounded-xl border border-surface-border shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<{
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}> = ({ title, subtitle, action, className, children }) => {
  if (children) {
    return <div className={cn('p-5 sm:p-6 border-b border-surface-border', className)}>{children}</div>;
  }
  return (
    <div className={cn('p-5 sm:p-6 border-b border-slate-100 flex items-start justify-between gap-4', className)}>
      <div>
        {title && <h3 className="text-base sm:text-lg font-semibold text-slate-900">{title}</h3>}
        {subtitle && <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
};

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <div className={cn('p-5 sm:p-6', className)} {...props}>
      {children}
    </div>
  );
};

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <div className={cn('p-4 sm:p-5 bg-slate-50/70 border-t border-slate-100 text-xs sm:text-sm', className)} {...props}>
      {children}
    </div>
  );
};
