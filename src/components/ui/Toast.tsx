import React, { useEffect } from 'react';
import { cn } from '@/utils/cn';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export interface ToastProps {
  isOpen: boolean;
  onClose: () => void;
  variant?: 'error' | 'success' | 'info' | 'warning';
  title?: string;
  message: string;
  duration?: number; // ms before auto-closing (0 to keep indefinitely)
}

export const Toast: React.FC<ToastProps> = ({
  isOpen,
  onClose,
  variant = 'error',
  title,
  message,
  duration = 5000,
}) => {
  useEffect(() => {
    if (!isOpen || duration <= 0) return;
    const timer = setTimeout(() => {
      onClose();
    }, duration);
    return () => clearTimeout(timer);
  }, [isOpen, duration, onClose]);

  if (!isOpen) return null;

  const configs = {
    error: {
      border: 'border-red-200/90',
      bg: 'bg-white',
      icon: <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />,
      titleColor: 'text-red-950',
      textColor: 'text-red-800',
      accentBar: 'bg-red-500',
    },
    success: {
      border: 'border-emerald-200/90',
      bg: 'bg-white',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />,
      titleColor: 'text-emerald-950',
      textColor: 'text-emerald-800',
      accentBar: 'bg-emerald-500',
    },
    info: {
      border: 'border-blue-200/90',
      bg: 'bg-white',
      icon: <Info className="w-5 h-5 text-blue-600 flex-shrink-0" />,
      titleColor: 'text-blue-950',
      textColor: 'text-blue-800',
      accentBar: 'bg-blue-500',
    },
    warning: {
      border: 'border-amber-200/90',
      bg: 'bg-white',
      icon: <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />,
      titleColor: 'text-amber-950',
      textColor: 'text-amber-800',
      accentBar: 'bg-amber-500',
    },
  };

  const current = configs[variant];

  return (
    <aside
      aria-label="Notification popup"
      className="fixed top-5 right-5 z-50 max-w-sm sm:max-w-md w-[calc(100vw-2.5rem)] shadow-2xl animate-in fade-in slide-in-from-top-4 duration-200"
    >
      <div
        className={cn(
          'relative flex items-start gap-3 p-4 rounded-xl border overflow-hidden bg-white/95 backdrop-blur-sm',
          current.border
        )}
      >
        <div className={cn('absolute left-0 top-0 bottom-0 w-1.5', current.accentBar)} />
        <div className="flex-shrink-0 mt-0.5">{current.icon}</div>
        <div className="flex-1 min-w-0 pr-1">
          {title && (
            <h5 className={cn('text-sm font-semibold tracking-tight', current.titleColor)}>
              {title}
            </h5>
          )}
          <p className={cn('text-xs sm:text-sm mt-0.5 leading-relaxed break-words', current.textColor)}>
            {message}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex-shrink-0 text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100 transition-colors"
          aria-label="Close notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
};

