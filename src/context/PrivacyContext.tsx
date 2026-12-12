import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export const PRIVACY_MASK_IDENTITY_KEY = 'ipo_manager_mask_identity';
export const PRIVACY_HIDE_FINANCIALS_KEY = 'ipo_manager_hide_financials';

export const HIDDEN_AMOUNT = '••••••';
export const HIDDEN_PERCENT = '•••%';

interface PrivacyContextValue {
  maskIdentity: boolean;
  hideFinancials: boolean;
  setMaskIdentity: (value: boolean) => void;
  toggleMaskIdentity: () => void;
  setHideFinancials: (value: boolean) => void;
  toggleHideFinancials: () => void;
  formatPan: (pan: string | null | undefined, fallback?: string) => string;
  formatMobile: (mobile: string | null | undefined, fallback?: string) => string;
  maskFinancialValue: (formattedValue: string) => string;
  maskPercentValue: (formattedValue: string) => string;
}

const PrivacyContext = createContext<PrivacyContextValue | undefined>(undefined);

function readStoredBoolean(key: string, defaultValue = false): boolean {
  try {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(key);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    }
  } catch {
    // Ignore storage access errors
  }
  return defaultValue;
}

function maskPanString(pan: string): string {
  const trimmed = pan.trim();
  if (trimmed.length === 10) {
    return `${trimmed.slice(0, 5)}****${trimmed.slice(9)}`;
  }
  if (trimmed.length > 4) {
    return `${trimmed.slice(0, 2)}${'*'.repeat(trimmed.length - 3)}${trimmed.slice(-1)}`;
  }
  return trimmed;
}

function maskMobileString(mobile: string): string {
  const clean = mobile.replace(/\D/g, '');
  if (clean.length === 10) {
    return `${clean.slice(0, 2)}••••${clean.slice(6)}`;
  }
  if (clean.length >= 6) {
    return `${clean.slice(0, 2)}••••${clean.slice(-2)}`;
  }
  return mobile;
}

export const PrivacyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [maskIdentity, setMaskIdentityState] = useState<boolean>(() =>
    readStoredBoolean(PRIVACY_MASK_IDENTITY_KEY, false),
  );
  const [hideFinancials, setHideFinancialsState] = useState<boolean>(() =>
    readStoredBoolean(PRIVACY_HIDE_FINANCIALS_KEY, false),
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(PRIVACY_MASK_IDENTITY_KEY, String(maskIdentity));
    } catch {
      // Ignore storage access errors
    }
  }, [maskIdentity]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PRIVACY_HIDE_FINANCIALS_KEY, String(hideFinancials));
    } catch {
      // Ignore storage access errors
    }
  }, [hideFinancials]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === PRIVACY_MASK_IDENTITY_KEY && (e.newValue === 'true' || e.newValue === 'false')) {
        setMaskIdentityState(e.newValue === 'true');
      }
      if (e.key === PRIVACY_HIDE_FINANCIALS_KEY && (e.newValue === 'true' || e.newValue === 'false')) {
        setHideFinancialsState(e.newValue === 'true');
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setMaskIdentity = useCallback((value: boolean) => setMaskIdentityState(value), []);
  const toggleMaskIdentity = useCallback(() => setMaskIdentityState((prev) => !prev), []);

  const setHideFinancials = useCallback((value: boolean) => setHideFinancialsState(value), []);
  const toggleHideFinancials = useCallback(() => setHideFinancialsState((prev) => !prev), []);

  const formatPan = useCallback(
    (pan: string | null | undefined, fallback = 'Not stored'): string => {
      if (!pan || !pan.trim()) return fallback;
      return maskIdentity ? maskPanString(pan) : pan;
    },
    [maskIdentity],
  );

  const formatMobile = useCallback(
    (mobile: string | null | undefined, fallback = '—'): string => {
      if (!mobile || !mobile.trim()) return fallback;
      return maskIdentity ? maskMobileString(mobile) : mobile;
    },
    [maskIdentity],
  );

  const maskFinancialValue = useCallback(
    (formattedValue: string): string => {
      return hideFinancials ? HIDDEN_AMOUNT : formattedValue;
    },
    [hideFinancials],
  );

  const maskPercentValue = useCallback(
    (formattedValue: string): string => {
      return hideFinancials ? HIDDEN_PERCENT : formattedValue;
    },
    [hideFinancials],
  );

  return (
    <PrivacyContext.Provider
      value={{
        maskIdentity,
        hideFinancials,
        setMaskIdentity,
        toggleMaskIdentity,
        setHideFinancials,
        toggleHideFinancials,
        formatPan,
        formatMobile,
        maskFinancialValue,
        maskPercentValue,
      }}
    >
      {children}
    </PrivacyContext.Provider>
  );
};

export function usePrivacy(): PrivacyContextValue {
  const ctx = useContext(PrivacyContext);
  if (!ctx) {
    throw new Error('usePrivacy must be used within a PrivacyProvider');
  }
  return ctx;
}
