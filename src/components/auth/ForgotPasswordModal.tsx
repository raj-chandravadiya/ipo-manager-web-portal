import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  KeyRound,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  initialEmail?: string;
  onClose: () => void;
  onRequestOtp: (email: string) => Promise<{
    success: boolean;
    error?: string;
    expiresInMinutes?: number;
  }>;
  onResetPassword: (
    email: string,
    otp: string,
    newPassword: string,
  ) => Promise<{
    success: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
  }>;
  onResetSuccess?: (email: string) => void;
}

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 30;

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  isOpen,
  initialEmail = '',
  onClose,
  onRequestOtp,
  onResetPassword,
  onResetSuccess,
}) => {
  const [step, setStep] = useState<'EMAIL' | 'RESET'>('EMAIL');
  const [email, setEmail] = useState(initialEmail);
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [expiryMinutes, setExpiryMinutes] = useState(10);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (isOpen) {
      setStep('EMAIL');
      setEmail(initialEmail || '');
      setDigits(Array(OTP_LENGTH).fill(''));
      setNewPassword('');
      setConfirmPassword('');
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setErrorMessage(null);
      setInfoMessage(null);
      setCooldown(0);
      setExpiryMinutes(10);
    }
  }, [isOpen, initialEmail]);

  useEffect(() => {
    if (!isOpen || cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, cooldown]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isSendingOtp && !isResetting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSendingOtp, isResetting, onClose]);

  if (!isOpen) return null;

  const otpValue = digits.join('');

  const handleRequestOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid registered email address.');
      return;
    }

    setIsSendingOtp(true);
    setErrorMessage(null);
    setInfoMessage(null);

    try {
      const res = await onRequestOtp(trimmedEmail);
      if (res.success) {
        setEmail(trimmedEmail);
        setExpiryMinutes(res.expiresInMinutes ?? 10);
        setDigits(Array(OTP_LENGTH).fill(''));
        setCooldown(RESEND_COOLDOWN_SECONDS);
        setStep('RESET');
        setInfoMessage(`6-digit reset OTP sent to ${trimmedEmail}.`);
        setTimeout(() => inputRefs.current[0]?.focus(), 80);
      } else {
        setErrorMessage(res.error || 'Unable to send verification code.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to send verification code right now.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    const clean = rawValue.replace(/\D/g, '');
    setErrorMessage(null);

    if (!clean) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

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

  const handleResendClick = async () => {
    if (cooldown > 0 || isSendingOtp || isResetting) return;
    setIsSendingOtp(true);
    setErrorMessage(null);
    setInfoMessage(null);

    try {
      const res = await onRequestOtp(email.trim().toLowerCase());
      if (res.success) {
        if (res.expiresInMinutes) setExpiryMinutes(res.expiresInMinutes);
        setDigits(Array(OTP_LENGTH).fill(''));
        setCooldown(RESEND_COOLDOWN_SECONDS);
        setInfoMessage('A fresh 6-digit verification code has been sent.');
        setTimeout(() => inputRefs.current[0]?.focus(), 50);
      } else {
        setErrorMessage(res.error || 'Unable to resend verification code.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to resend verification code.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (otpValue.length !== OTP_LENGTH) {
      setErrorMessage('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d)/;
    if (newPassword.length < 8 || newPassword.length > 64 || !passwordPattern.test(newPassword)) {
      setErrorMessage(
        'New password must be 8–64 characters and contain at least one letter and one number.',
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsResetting(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const res = await onResetPassword(cleanEmail, otpValue, newPassword);
      if (res.success) {
        onResetSuccess?.(cleanEmail);
      } else {
        setErrorMessage(res.error || 'Failed to reset password. Please check your OTP.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to reset password right now.');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={() => !isSendingOtp && !isResetting && onClose()}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200/90 shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-50/90 to-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0e4b3e] text-white flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">Reset password</h2>
              <p className="text-xs text-slate-500 truncate">
                {step === 'EMAIL'
                  ? 'Verify your registered email via OTP'
                  : 'Enter 6-digit OTP and set a new password'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSendingOtp || isResetting}
            aria-label="Close reset password dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === 'EMAIL' ? (
          <form onSubmit={handleRequestOtpSubmit} className="p-5 sm:p-6 space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Enter your registered email address and we will send you a 6-digit verification code
              to confirm your identity and reset your password.
            </p>

            <Input
              label="Registered email address"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              required
              disabled={isSendingOtp}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrorMessage(null);
              }}
              placeholder="name@example.com"
            />

            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full gap-2"
              isLoading={isSendingOtp}
            >
              <span>{isSendingOtp ? 'Sending code...' : 'Send verification code'}</span>
            </Button>
          </form>
        ) : (
          <form onSubmit={handleResetSubmit} className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <div className="text-slate-500">Code sent to ({expiryMinutes}m expiry)</div>
                <div className="font-bold text-slate-900 truncate">{email}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStep('EMAIL');
                  setErrorMessage(null);
                  setInfoMessage(null);
                }}
                disabled={isResetting || isSendingOtp}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0e4b3e] hover:underline shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                Change
              </button>
            </div>

            {/* 6-digit OTP Grid */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">
                  Verification code
                </label>
                <button
                  type="button"
                  onClick={handleResendClick}
                  disabled={cooldown > 0 || isSendingOtp || isResetting}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0e4b3e] hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                >
                  <RefreshCw className={`w-3 h-3 ${isSendingOtp ? 'animate-spin' : ''}`} />
                  <span>
                    {isSendingOtp
                      ? 'Sending...'
                      : cooldown > 0
                        ? `Resend in ${cooldown}s`
                        : 'Resend OTP'}
                  </span>
                </button>
              </div>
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
                    disabled={isResetting}
                    value={digit}
                    onChange={(e) => handleDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDownInput(index, e)}
                    onPaste={handlePaste}
                    aria-label={`Reset OTP digit ${index + 1}`}
                    className="w-full h-11 text-center text-base sm:text-lg font-bold font-mono rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b3e]/30 focus:border-[#0e4b3e] disabled:opacity-60 transition-colors"
                  />
                ))}
              </div>
            </div>

            <Input
              label="New password"
              type={showNewPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={isResetting}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setErrorMessage(null);
              }}
              helperText="Min. 8 chars with at least one letter and one number."
              placeholder="••••••••••••"
              suffixIcon={
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  className="text-slate-400 hover:text-slate-600 focus:outline-none p-0.5"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />

            <Input
              label="Confirm new password"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={isResetting}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setErrorMessage(null);
              }}
              placeholder="••••••••••••"
              suffixIcon={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  className="text-slate-400 hover:text-slate-600 focus:outline-none p-0.5"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              }
            />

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

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full gap-2"
              isLoading={isResetting}
              disabled={isSendingOtp}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isResetting ? 'Updating password...' : 'Verify & Reset Password'}</span>
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};
