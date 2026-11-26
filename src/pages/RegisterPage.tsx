import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Toast } from '@/components/ui/Toast';
import { AuthBrandingPanel } from '@/components/auth/AuthBrandingPanel';

interface FormFieldErrors {
  name?: string;
  email?: string;
  panNumber?: string;
  mobileNumber?: string;
  password?: string;
  confirmPassword?: string;
}

interface ToastState {
  isOpen: boolean;
  variant: 'error' | 'success';
  title: string;
  message: string;
}

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { register, isAuthenticated } = useAuth();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // Form input states
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Frontend validation errors: visible strictly below respective input fields
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});

  // Backend notifications: visible strictly in upper-right pop-up
  const [toast, setToast] = useState<ToastState>({
    isOpen: false,
    variant: 'error',
    title: '',
    message: '',
  });

  const closeToast = () => {
    setToast((prev) => ({ ...prev, isOpen: false }));
  };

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

  // Comprehensive Frontend Validation - strictly populates inline errors below inputs
  const validateForm = (): boolean => {
    const errors: FormFieldErrors = {};

    // 1. Full Name validation (2 to 100 characters)
    const trimmedName = name.trim();
    if (!trimmedName) {
      errors.name = 'Full name is required';
    } else if (trimmedName.length < 2) {
      errors.name = 'Name must be at least 2 characters long';
    } else if (trimmedName.length > 100) {
      errors.name = 'Name cannot exceed 100 characters';
    }

    // 2. Email Address validation
    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail) {
      errors.email = 'Email address is required';
    } else if (!emailRegex.test(trimmedEmail)) {
      errors.email = 'Valid email address is required (e.g. name@example.com)';
    } else if (trimmedEmail.length > 255) {
      errors.email = 'Email cannot exceed 255 characters';
    }

    // 3. Indian PAN Number validation (5 uppercase letters, 4 digits, 1 uppercase letter)
    const trimmedPan = panNumber.trim().toUpperCase();
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    if (!trimmedPan) {
      errors.panNumber = 'PAN number is required';
    } else if (!panRegex.test(trimmedPan)) {
      errors.panNumber = 'PAN number must be a valid 10-character Indian PAN (e.g. ABCDE1234F)';
    }

    // 4. Indian Mobile Number validation (10 digits starting with 6, 7, 8 or 9)
    const trimmedMobile = mobileNumber.trim();
    const mobileRegex = /^[6-9]\d{9}$/;
    if (!trimmedMobile) {
      errors.mobileNumber = 'Mobile number is required';
    } else if (!mobileRegex.test(trimmedMobile)) {
      errors.mobileNumber = 'Mobile number must be a valid 10-digit Indian number starting with 6-9';
    }

    // 5. Password validation (min 8 chars, max 64, at least 1 letter and 1 number)
    const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d)/;
    if (!password) {
      errors.password = 'Password is required';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long';
    } else if (password.length > 64) {
      errors.password = 'Password cannot exceed 64 characters';
    } else if (!passwordPattern.test(password)) {
      errors.password = 'Password must contain at least one letter and one number';
    }

    // 6. Confirm Password validation
    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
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
      const res = await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        panNumber: panNumber.trim().toUpperCase(),
        mobileNumber: mobileNumber.trim(),
      });

      if (res.success) {
        setIsSuccess(true);

        // Display success pop-up on right upper side
        setToast({
          isOpen: true,
          variant: 'success',
          title: 'Registration Successful!',
          message: 'Your account has been created successfully. Redirecting to the login page...',
        });

        // After success redirect to login page
        setTimeout(() => {
          navigate('/login', {
            state: {
              email: email.trim().toLowerCase(),
              registered: true,
            },
          });
        }, 1500);
      } else {
        // Display backend error strictly on pop-up right upper side
        let title = 'Registration Error';
        if (res.code === 'DUPLICATE_EMAIL') {
          title = 'Email Already Registered';
        } else if (res.code === 'DUPLICATE_PAN') {
          title = 'PAN Already Registered';
        } else if (res.code === 'DUPLICATE_MOBILE') {
          title = 'Mobile Number Already Registered';
        } else if (res.code === 'VALIDATION_ERROR') {
          title = 'Validation Error (Server)';
        } else if (res.code === 'NETWORK_ERROR') {
          title = 'Connection Error';
        }

        setToast({
          isOpen: true,
          variant: 'error',
          title,
          message: res.error || 'Registration failed. Please check your details and try again.',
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
        duration={toast.variant === 'success' ? 4000 : 6000}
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
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Create your account</h1>
            <p className="text-sm text-slate-500 mt-1.5">
              Start with your identity. Add holders and applications after signing in.
            </p>
          </div>

          {/* Registration Form - frontend errors strictly below input fields */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Full name"
              type="text"
              required
              disabled={isLoading || isSuccess}
              value={name}
              onChange={(e) => handleFieldChange('name', e.target.value, setName)}
              error={fieldErrors.name}
              placeholder="e.g. Rajesh Kumar"
              helperText="Your legal name as per government records."
            />

            <Input
              label="Email address"
              type="email"
              required
              disabled={isLoading || isSuccess}
              value={email}
              onChange={(e) => handleFieldChange('email', e.target.value, setEmail)}
              error={fieldErrors.email}
              placeholder="name@example.com"
              helperText="We will send bidding confirmations to this email."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="PAN Number"
                type="text"
                required
                maxLength={10}
                disabled={isLoading || isSuccess}
                value={panNumber}
                onChange={(e) =>
                  handleFieldChange('panNumber', e.target.value.toUpperCase(), setPanNumber)
                }
                error={fieldErrors.panNumber}
                helperText="10 characters (e.g. ABCDE1234F)."
                placeholder="ABCDE1234F"
              />

              <Input
                label="Mobile Number"
                type="tel"
                required
                maxLength={10}
                disabled={isLoading || isSuccess}
                value={mobileNumber}
                onChange={(e) =>
                  handleFieldChange(
                    'mobileNumber',
                    e.target.value.replace(/\D/g, ''),
                    setMobileNumber
                  )
                }
                error={fieldErrors.mobileNumber}
                helperText="10 digits starting with 6-9."
                placeholder="9876543210"
              />
            </div>

            <Input
              label="Password"
              type="password"
              required
              disabled={isLoading || isSuccess}
              value={password}
              onChange={(e) => handleFieldChange('password', e.target.value, setPassword)}
              error={fieldErrors.password}
              helperText="Min. 8 characters with at least one letter and one number."
              placeholder="••••••••••••"
            />

            <Input
              label="Confirm password"
              type="password"
              required
              disabled={isLoading || isSuccess}
              value={confirmPassword}
              onChange={(e) =>
                handleFieldChange('confirmPassword', e.target.value, setConfirmPassword)
              }
              error={fieldErrors.confirmPassword}
              helperText="Re-enter your password to confirm."
              placeholder="••••••••••••"
            />

            <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg text-xs text-slate-500 leading-relaxed flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>
                By creating an account, you consent to securely storing your identity and investment
                records. Banking passwords, PINs, and OTPs are never stored or requested.
              </span>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full sm:w-auto px-7"
                isLoading={isLoading}
                disabled={isSuccess}
              >
                {isSuccess ? 'Account Created' : isLoading ? 'Creating account...' : 'Create account'}
              </Button>
            </div>
          </form>

          {/* Switch to login */}
          <div className="pt-2 text-sm text-slate-600 flex items-center gap-1.5">
            <span>Already registered?</span>
            <NavLink
              to="/login"
              className="font-semibold text-forest-800 hover:text-forest-900 inline-flex items-center gap-1"
            >
              Sign in <ArrowRight className="w-3.5 h-3.5" />
            </NavLink>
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
