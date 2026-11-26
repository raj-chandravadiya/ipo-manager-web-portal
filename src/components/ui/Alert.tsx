import React from 'react';
import { cn } from '@/utils/cn';
import { Info, AlertTriangle, AlertCircle, CheckCircle2 } from 'lucide-react';

export interface AlertProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  variant?: 'info' | 'warning' | 'error' | 'success';
  title?: React.ReactNode;
  children?: React.ReactNode;
}

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  children,
  className,
  ...props
}) => {
  const configs = {
    info: {
      container: 'bg-blue-50/70 border-blue-200 text-blue-900',
      icon: <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />,
      titleColor: 'text-blue-950',
      textColor: 'text-blue-800',
    },
    warning: {
      container: 'bg-amber-50/80 border-amber-200 text-amber-900',
      icon: <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />,
      titleColor: 'text-amber-950',
      textColor: 'text-amber-800',
    },
    error: {
      container: 'bg-red-50/80 border-red-200 text-red-900',
      icon: <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />,
      titleColor: 'text-red-950',
      textColor: 'text-red-800',
    },
    success: {
      container: 'bg-emerald-50/80 border-emerald-200 text-emerald-900',
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />,
      titleColor: 'text-emerald-950',
      textColor: 'text-emerald-800',
    },
  };

  const current = configs[variant];

  return (
    <div
      className={cn(
        'flex items-start gap-3 p-4 rounded-xl border text-sm transition-all',
        current.container,
        className
      )}
      {...props}
    >
      {current.icon}
      <div className="flex-1">
        {title && <h4 className={cn('font-semibold text-sm mb-0.5', current.titleColor)}>{title}</h4>}
        {children && <div className={cn('text-xs sm:text-sm leading-relaxed', current.textColor)}>{children}</div>}
      </div>
    </div>
  );
};
