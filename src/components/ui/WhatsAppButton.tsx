import React, { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import type { Application } from '@/types';
import {
  buildApplicationWhatsAppUrl,
  canShareWhatsAppForApplication,
} from '@/utils/whatsapp';

interface WhatsAppButtonProps {
  application: Application;
  tabStatus?: string;
  effectiveCheckStatus?: string | null;
  allottedCount?: number;
  applicantName?: string | null;
  variant?: 'icon' | 'pill';
  className?: string;
}

export const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.78 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.19-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1-2.41.26-.29.57-.36.76-.36.19 0 .38 0 .55.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.15.12.32.02.51-.1.19-.15.31-.29.48-.15.17-.31.38-.44.51-.14.14-.29.3-.12.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.15.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.26.1 1.66.78 1.94.92.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
  </svg>
);

export const WhatsAppButton: React.FC<WhatsAppButtonProps> = ({
  application,
  tabStatus,
  effectiveCheckStatus,
  allottedCount,
  applicantName,
  variant = 'icon',
  className = '',
}) => {
  const { user, refreshProfile } = useAuth();

  useEffect(() => {
    if (user && !user.mobileNumber) {
      void refreshProfile().catch(() => {
        // Ignore transient profile sync error
      });
    }
  }, [user, refreshProfile]);
  const isVisible = canShareWhatsAppForApplication(application, {
    tabStatus,
    effectiveCheckStatus,
    allottedCount,
  });

  if (!isVisible) return null;

  const href = buildApplicationWhatsAppUrl(application, {
    tabStatus,
    effectiveCheckStatus,
    allottedCount,
    applicantName,
    senderMobileNumber: user?.mobileNumber,
  });

  if (variant === 'pill') {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        title="Send WhatsApp update to holder"
        aria-label="Send WhatsApp update"
        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl sm:rounded-lg text-xs font-semibold bg-[#e7f9ee] hover:bg-[#d3f4df] text-[#128C7E] border border-[#25D366]/40 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 dark:text-emerald-300 dark:border-emerald-700/60 transition-colors cursor-pointer ${className}`}
      >
        <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
        <span>WhatsApp</span>
      </a>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      title="Send WhatsApp update to holder"
      aria-label={`Send WhatsApp update for ${application.ipo?.companyName || 'application'}`}
      className={`inline-flex items-center justify-center rounded-lg border border-[#25D366]/40 bg-[#e7f9ee] hover:bg-[#d3f4df] text-[#128C7E] dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 dark:text-emerald-300 dark:border-emerald-700/60 transition-colors cursor-pointer ${className}`}
    >
      <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
    </a>
  );
};
