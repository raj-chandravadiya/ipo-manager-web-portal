import React, { useEffect, useRef, useState } from 'react';
import { X, MailCheck, ShieldCheck, RefreshCw, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface VerifyEmailOtpModalProps {
  isOpen: boolean;
  email: string;
  expiresInMinutes?: number;
  onClose: () => void;
  onVerify: (otp: string) => Promise<{ success: boolean; error?: string }>;
  onResend: () => Promise<{ success: boolean; error?: string; expiresInMinutes?: number }>;
  onVerifiedSuccess?: () => void;
}

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 30;

export const VerifyEmailOtpModal: React.FC<VerifyEmailOtpModalProps> = ({
  isOpen,
  email,
  expiresInMinutes = 10,
  onClose,
  onVerify,
  onResend,
  onVerifiedSuccess,
}) => {
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [activeExpiryMinutes, setActiveExpiryMinutes] = useState(expiresInMinutes);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (isOpen) {
      setDigits(Array(OTP_LENGTH).fill(''));
      setErrorMessage(null);
      setInfoMessage(null);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setActiveExpiryMinutes(expiresInMinutes);
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 60);
    }
  }, [isOpen, email, expiresInMinutes]);

  useEffect(() => {
    if (!isOpen || cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, cooldown]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isVerifying && !isResending) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isVerifying, isResending, onClose]);

  if (!isOpen || !email) return null;

  const otpValue = digits.join('');

  const handleDigitChange = (index: number, rawValue: string) => {
    const clean = rawValue.replace(/\D/g, '');
    setErrorMessage(null);
    setInfoMessage(null);

    if (!clean) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    // Handle paste or autofill into a single input box
    if (clean.length > 1) {
      const next = [...digits];
      for (let i = 0; i < clean.length && index + i < OTP_LENGTH; i++) {
        next[index + i] = clean[i] || '';
      }
      setDigits(next);
      const nextFocusIndex = Math.min(index + clean.length, OTP_LENGTH - 1);
      inputRefs.current[nextFocusIndex]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDownInput = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();

    const next = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i] || '';
    }
    setDigits(next);
    setErrorMessage(null);
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpValue.length !== OTP_LENGTH) {
      setErrorMessage('Please enter the complete 6-digit verification code.');
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);
    setInfoMessage(null);

    try {
      const result = await onVerify(otpValue);
      if (result.success) {
        onVerifiedSuccess?.();
      } else {
        setErrorMessage(result.error || 'Invalid verification code. Please try again.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to verify OTP right now.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResendClick = async () => {
    if (cooldown > 0 || isResending || isVerifying) return;
    setIsResending(true);
    setErrorMessage(null);
    setInfoMessage(null);

    try {
      const result = await onResend();
      if (result.success) {
        if (result.expiresInMinutes) {
          setActiveExpiryMinutes(result.expiresInMinutes);
        }
        setDigits(Array(OTP_LENGTH).fill(''));
        setCooldown(RESEND_COOLDOWN_SECONDS);
        setInfoMessage('A fresh 6-digit verification code has been sent to your email.');
        setTimeout(() => inputRefs.current[0]?.focus(), 50);
      } else {
        setErrorMessage(result.error || 'Unable to resend OTP right now.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to resend OTP right now.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={() => !isVerifying && !isResending && onClose()}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200/90 shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-50/90 to-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0e4b3e] text-white flex items-center justify-center shrink-0">
              <MailCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                Verify your email
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Enter the 6-digit OTP to activate account
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isVerifying || isResending}
            aria-label="Close OTP dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleVerifySubmit} className="p-5 sm:p-6 space-y-5">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-relaxed">
            We sent a 6-digit verification code to{' '}
            <span className="font-bold text-slate-900 break-all">{email}</span>. Valid for{' '}
            <span className="font-semibold text-slate-800">{activeExpiryMinutes} minutes</span>.
          </div>

          {/* 6-digit OTP Input Grid */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Verification code
            </label>
            <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? 'one-time-code' : 'off'}
                  maxLength={1}
                  disabled={isVerifying}
                  value={digit}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDownInput(index, e)}
                  onPaste={handlePaste}
                  aria-label={`OTP digit ${index + 1}`}
                  className="w-full h-12 sm:h-13 text-center text-lg sm:text-xl font-bold font-mono rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b3e]/30 focus:border-[#0e4b3e] disabled:opacity-60 transition-colors"
                />
              ))}
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {infoMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          <div className="space-y-3">
            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full gap-2"
              isLoading={isVerifying}
              disabled={isResending || otpValue.length !== OTP_LENGTH}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isVerifying ? 'Verifying...' : 'Verify & Activate Account'}</span>
            </Button>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-500">Didn&apos;t receive the code?</span>
              <button
                type="button"
                onClick={handleResendClick}
                disabled={cooldown > 0 || isResending || isVerifying}
                className="inline-flex items-center gap-1.5 font-semibold text-[#0e4b3e] hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
                <span>
                  {isResending
                    ? 'Sending...'
                    : cooldown > 0
                      ? `Resend in ${cooldown}s`
                      : 'Resend OTP'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
