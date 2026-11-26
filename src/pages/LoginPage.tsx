import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Toast } from '@/components/ui/Toast';
import { AuthBrandingPanel } from '@/components/auth/AuthBrandingPanel';

interface FormFieldErrors {
  email?: string;
  password?: string;
}

interface ToastState {
  isOpen: boolean;
  variant: 'error' | 'success' | 'info';
  title: string;
  message: string;
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated, sessionExpired, resetSessionExpired } = useAuth();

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

  // If redirected due to 1-hour session expiration or registration, display informative toast
  useEffect(() => {
    if (sessionExpired) {
      setToast({
        isOpen: true,
        variant: 'info',
        title: 'Session Expired',
        message: 'Your session has expired after 1 hour of activity. Please sign in again.',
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
        // Display backend error strictly on pop-up right upper side
        let title = 'Sign In Failed';
        if (res.code === 'INVALID_CREDENTIALS') {
          title = 'Invalid Credentials';
        } else if (res.code === 'ACCOUNT_DEACTIVATED') {
          title = 'Account Deactivated';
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
          'Unable to reach the backend server. Please verify the API is running on http://localhost:5000.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen flex bg-surface-ground">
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
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-12 lg:p-16 overflow-y-auto">
        <div className="max-w-md w-full mx-auto my-auto space-y-6">
          {/* Header pill */}
          <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-full">
            <Lock className="w-3.5 h-3.5 text-emerald-700" />
            <span>Personal investment workspace</span>
          </div>

          {/* Heading */}
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Welcome back</h1>
            <p className="text-sm text-slate-500 mt-1.5">
              Sign in to keep your investment records in perspective.
            </p>
          </div>

          {/* Sign In Form - frontend errors strictly below input fields */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Email address"
              type="email"
              required
              disabled={isLoading || isSuccess}
              value={email}
              onChange={(e) => handleFieldChange('email', e.target.value, setEmail)}
              error={fieldErrors.email}
              helperText="Use the email you registered with."
              placeholder="name@example.com"
            />

            <Input
              label="Password"
              type="password"
              required
              disabled={isLoading || isSuccess}
              value={password}
              onChange={(e) => handleFieldChange('password', e.target.value, setPassword)}
              error={fieldErrors.password}
              placeholder="Enter your password"
            />

            <div className="pt-2">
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
          <div className="pt-2 text-sm text-slate-600 flex items-center gap-1.5">
            <span>New to IPO Manager?</span>
            <NavLink
              to="/register"
              className="font-semibold text-forest-800 hover:text-forest-900 inline-flex items-center gap-1"
            >
              Create account <ArrowRight className="w-3.5 h-3.5" />
            </NavLink>
          </div>

          {/* Session privacy notice */}
          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100 flex items-start gap-3 text-xs text-slate-600">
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
        <div className="max-w-md w-full mx-auto pt-8 text-[11px] text-slate-400 leading-relaxed border-t border-slate-100 mt-8">
          <div>IPO Manager · Secure identity and investment records</div>
          <div>Your details are used only to manage this workspace.</div>
        </div>
      </div>
    </div>
  );
};
