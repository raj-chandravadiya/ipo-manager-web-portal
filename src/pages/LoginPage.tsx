import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Lock, ArrowRight, ShieldCheck, TrendingUp, Eye, EyeOff, AlertTriangle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Toast } from '@/components/ui/Toast';
import { AuthBrandingPanel } from '@/components/auth/AuthBrandingPanel';
import { VerifyEmailOtpModal } from '@/components/auth/VerifyEmailOtpModal';
import { ForgotPasswordModal } from '@/components/auth/ForgotPasswordModal';

interface FormFieldErrors {
  email?: string;
  password?: string;
}

interface ToastState {
  isOpen: boolean;
  variant: 'error' | 'success' | 'info' | 'warning';
  title: string;
  message: string;
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    login,
    verifyEmailOtp,
    resendEmailOtp,
    forgotPassword,
    resetPassword,
    isAuthenticated,
    sessionExpired,
    resetSessionExpired,
  } = useAuth();

  // If already authenticated, redirect to dashboard
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // Form input states
  const [email, setEmail] = useState<string>((location.state as any)?.email || '');
  const [password, setPassword] = useState('');

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showSessionExpiredAlert, setShowSessionExpiredAlert] = useState(false);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [isOtpModalOpen, setIsOtpModalOpen] = useState(false);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);

  // Guard so registration redirect message only fires once
  const hasHandledRedirectMessage = useRef(false);

  // Frontend validation errors: visible strictly below respective input fields
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});

  // Backend notifications: visible strictly on upper-right pop-up
  const [toast, setToast] = useState<ToastState>({
    isOpen: false,
    variant: 'error',
    title: '',
    message: '',
  });

  const closeToast = () => {
    setToast((prev) => ({ ...prev, isOpen: false }));
  };

  // If redirected due to session expiration or registration, display informative toast & alert
  useEffect(() => {
    if (sessionExpired) {
      setShowSessionExpiredAlert(true);
      setToast({
        isOpen: true,
        variant: 'warning',
        title: 'Session Expired',
        message: 'Session expired. Please login again.',
      });
      resetSessionExpired();
      return;
    }

    if (!hasHandledRedirectMessage.current && (location.state as any)?.registered) {
      hasHandledRedirectMessage.current = true;
      setToast({
        isOpen: true,
        variant: 'info',
        title: 'Account Created',
        message: 'Your account was created successfully. Please sign in with your password.',
      });
      // Clear location state from history so it doesn't replay on re-renders or refreshes
      window.history.replaceState({}, document.title);
    }
  }, [sessionExpired, resetSessionExpired, location.state]);

  // Clear specific inline field error when user modifies that field
  const handleFieldChange = (
    field: keyof FormFieldErrors,
    value: string,
    setter: (val: string) => void
  ) => {
    setter(value);
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Frontend validation logic - strictly populates inline errors below inputs
  const validateForm = (): boolean => {
    const errors: FormFieldErrors = {};

    // 1. Email validation
    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail) {
      errors.email = 'Email address is required';
    } else if (!emailRegex.test(trimmedEmail)) {
      errors.email = 'Valid email address is required (e.g. name@example.com)';
    }

    // 2. Password validation
    if (!password) {
      errors.password = 'Password is required';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Frontend validation: errors appear strictly below input fields, no pop-up
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      const res = await login(email.trim().toLowerCase(), password);

      if (res.success) {
        setIsSuccess(true);

        // Display success pop-up on right upper side
        setToast({
          isOpen: true,
          variant: 'success',
          title: 'Signed In Successfully!',
          message: 'Welcome back! Redirecting to your investment workspace...',
        });

        // Smooth transition to dashboard
        setTimeout(() => {
          navigate('/dashboard');
        }, 1200);
      } else {
        if (res.code === 'EMAIL_NOT_VERIFIED') {
          const targetEmail = email.trim().toLowerCase();
          setPendingVerificationEmail(targetEmail);
          setIsOtpModalOpen(true);
          setToast({
            isOpen: true,
            variant: 'warning',
            title: 'Email Verification Required',
            message: 'Please enter the 6-digit OTP sent to your email or resend a new code.',
          });
          return;
        }

        // Display backend error strictly on pop-up right upper side
        let title = 'Sign In Failed';
        if (res.code === 'INVALID_CREDENTIALS') {
          title = 'Invalid Credentials';
        } else if (res.code === 'ACCOUNT_DEACTIVATED' || res.code === 'ACCOUNT_INACTIVE') {
          title = 'Account Inactive';
        } else if (res.code === 'VALIDATION_ERROR') {
          title = 'Validation Error (Server)';
        } else if (res.code === 'NETWORK_ERROR') {
          title = 'Connection Error';
        }

        setToast({
          isOpen: true,
          variant: 'error',
          title,
          message:
            res.error || 'The email or password is incorrect. Check your details and try again.',
        });
      }
    } catch (err: any) {
      // Display unexpected backend/network error strictly on pop-up right upper side
      setToast({
        isOpen: true,
        variant: 'error',
        title: 'Backend Connection Error',
        message:
          err.message ||
          'Unable to reach the backend server. Please check your network connection and server status.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex bg-surface-ground overflow-x-hidden">
      {/* Upper-right Pop-up Toast for all Backend Errors & Success */}
      <Toast
        isOpen={toast.isOpen}
        onClose={closeToast}
        variant={toast.variant}
        title={toast.title}
        message={toast.message}
        duration={toast.variant === 'success' ? 3500 : 6000}
      />

      {/* Left split-screen brand panel */}
      <AuthBrandingPanel />

      {/* Right form container */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-5 sm:p-10 lg:p-16 overflow-y-auto">
        <div className="max-w-md w-full mx-auto my-auto space-y-5 sm:space-y-6">
          {/* Mobile Brand Header (hidden on lg where left panel is visible) */}
          <div className="lg:hidden flex items-center justify-between gap-2 pb-1">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#06261f] border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-xs">
                <TrendingUp className="w-4 h-4" />
              </div>
              <span className="font-bold text-lg text-slate-900 tracking-tight">IPO Manager</span>
            </div>
            <div className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
              <Lock className="w-3 h-3 text-emerald-700" />
              <span>Secure</span>
            </div>
          </div>

          {/* Desktop Header pill */}
          <div className="hidden lg:inline-flex items-center gap-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-full">
            <Lock className="w-3.5 h-3.5 text-emerald-700" />
            <span>Personal investment workspace</span>
          </div>

          {/* Heading */}
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Welcome back
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 sm:mt-1.5">
              Sign in to keep your investment records in perspective.
            </p>
          </div>

          {showSessionExpiredAlert && (
            <div className="p-3 sm:p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-semibold block">Session expired. Please login again.</span>
              </div>
            </div>
          )}

          {/* Sign In Form - frontend errors strictly below input fields */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Email address"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              required
              disabled={isLoading || isSuccess}
              value={email}
              onChange={(e) => handleFieldChange('email', e.target.value, setEmail)}
              error={fieldErrors.email}
              helperText="Use the email you registered with."
              placeholder="name@example.com"
            />

            <div className="space-y-1.5">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                disabled={isLoading || isSuccess}
                value={password}
                onChange={(e) => handleFieldChange('password', e.target.value, setPassword)}
                error={fieldErrors.password}
                placeholder="Enter your password"
                suffixIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="text-slate-400 hover:text-slate-600 focus:outline-none p-0.5"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsForgotModalOpen(true)}
                  disabled={isLoading || isSuccess}
                  className="text-xs font-semibold text-forest-800 hover:text-forest-900 hover:underline cursor-pointer disabled:opacity-50"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            <div className="pt-1 sm:pt-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full sm:w-auto px-7"
                isLoading={isLoading}
                disabled={isSuccess}
              >
                {isSuccess ? 'Signed In' : isLoading ? 'Signing in...' : 'Sign in'}
              </Button>
            </div>
          </form>

          {/* Switch to register */}
          <div className="text-xs sm:text-sm text-slate-600 flex items-center justify-center sm:justify-start gap-1.5">
            <span>New to IPO Manager?</span>
            <NavLink
              to="/register"
              className="font-semibold text-forest-800 hover:text-forest-900 inline-flex items-center gap-1"
            >
              Create account <ArrowRight className="w-3.5 h-3.5" />
            </NavLink>
          </div>

          {/* Session privacy notice */}
          <div className="p-3 sm:p-4 rounded-xl bg-blue-50/60 border border-blue-100 flex items-start gap-2.5 sm:gap-3 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-900 block mb-0.5">
                Your session stays private
              </span>
              Never share your password. Sign out after using a shared device.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="max-w-md w-full mx-auto pt-5 mt-6 sm:pt-8 sm:mt-8 text-[11px] text-slate-400 leading-relaxed border-t border-slate-100 text-center sm:text-left">
          <div>IPO Manager · Secure identity and investment records</div>
          <div>Your details are used only to manage this workspace.</div>
        </div>
      </div>

      {/* Email Verification OTP Modal if unverified user attempts login */}
      <VerifyEmailOtpModal
        isOpen={isOtpModalOpen}
        email={pendingVerificationEmail || ''}
        onClose={() => setIsOtpModalOpen(false)}
        onVerify={async (otp) => {
          const targetEmail = pendingVerificationEmail || email.trim().toLowerCase();
          return verifyEmailOtp(targetEmail, otp);
        }}
        onResend={async () => {
          const targetEmail = pendingVerificationEmail || email.trim().toLowerCase();
          return resendEmailOtp(targetEmail);
        }}
        onVerifiedSuccess={() => {
          setIsOtpModalOpen(false);
          setIsSuccess(true);
          setToast({
            isOpen: true,
            variant: 'success',
            title: 'Email Verified!',
            message: 'Your account is now active. Redirecting to your workspace...',
          });
        }}
      />

      {/* Forgot / Reset Password Modal (Verifies Email via 6-digit OTP) */}
      <ForgotPasswordModal
        isOpen={isForgotModalOpen}
        initialEmail={email.trim().toLowerCase()}
        onClose={() => setIsForgotModalOpen(false)}
        onRequestOtp={forgotPassword}
        onResetPassword={resetPassword}
        onResetSuccess={(verifiedEmail) => {
          setIsForgotModalOpen(false);
          setEmail(verifiedEmail);
          setPassword('');
          setToast({
            isOpen: true,
            variant: 'success',
            title: 'Password Reset Successfully',
            message: 'Your email is verified and password updated. Please sign in.',
          });
        }}
      />
    </div>
  );
};
