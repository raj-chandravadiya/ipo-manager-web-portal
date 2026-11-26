import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, KeyRound, ShieldCheck, RefreshCw, Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Toast } from '@/components/ui/Toast';
import { cn } from '@/utils/cn';

interface PasswordFieldErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmNewPassword?: string;
}

interface ToastState {
  isOpen: boolean;
  variant: 'error' | 'success' | 'info';
  title: string;
  message: string;
}

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout, changePassword, refreshProfile } = useAuth();

  // Profile Fetching / Syncing State
  const [isFetchingProfile, setIsFetchingProfile] = useState(false);

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<PasswordFieldErrors>({});

  // Notification Toast State (upper-right pop-up)
  const [toast, setToast] = useState<ToastState>({
    isOpen: false,
    variant: 'error',
    title: '',
    message: '',
  });

  const closeToast = () => {
    setToast((prev) => ({ ...prev, isOpen: false }));
  };

  // Refresh profile triggered ONLY on explicitly clicking the Refresh button
  const handleRefreshProfile = async () => {
    setIsFetchingProfile(true);
    try {
      await refreshProfile();
      setToast({
        isOpen: true,
        variant: 'success',
        title: 'Profile Synced',
        message: 'Account details successfully synchronized from server.',
      });
    } catch (err: any) {
      // Backend error displayed strictly on upper-right toast
      setToast({
        isOpen: true,
        variant: 'error',
        title: 'Sync Failed',
        message: err.message || 'Unable to fetch latest profile details from server.',
      });
    } finally {
      setIsFetchingProfile(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const userInitials = user?.name
    ? user.name
        .split(' ')
        .filter(Boolean)
        .map((n: string) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'U';

  const formattedJoinedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Recent';

  const handlePasswordFieldChange = (
    field: keyof PasswordFieldErrors,
    value: string,
    setter: (val: string) => void
  ) => {
    setter(value);
    if (passwordErrors[field]) {
      setPasswordErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Change Password Handler
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors: PasswordFieldErrors = {};

    if (!currentPassword) {
      errors.currentPassword = 'Please enter your current password.';
    }

    const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d)/;
    if (!newPassword) {
      errors.newPassword = 'New password is required.';
    } else if (newPassword.length < 8) {
      errors.newPassword = 'New password must be at least 8 characters long.';
    } else if (newPassword.length > 64) {
      errors.newPassword = 'New password cannot exceed 64 characters.';
    } else if (!passwordPattern.test(newPassword)) {
      errors.newPassword = 'Password must contain at least one letter and one number.';
    }

    if (!confirmNewPassword) {
      errors.confirmNewPassword = 'Please confirm your new password.';
    } else if (newPassword !== confirmNewPassword) {
      errors.confirmNewPassword = 'New password and confirmation password do not match.';
    }

    setPasswordErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await changePassword({
        currentPassword,
        newPassword,
      });

      if (res.success) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
        setToast({
          isOpen: true,
          variant: 'success',
          title: 'Password Changed',
          message: 'Your account password has been updated successfully.',
        });
      } else {
        let title = 'Password Change Failed';
        if (res.code === 'INVALID_CURRENT_PASSWORD') {
          title = 'Incorrect Password';
        } else if (res.code === 'VALIDATION_ERROR') {
          title = 'Validation Error (Server)';
        }

        setToast({
          isOpen: true,
          variant: 'error',
          title,
          message: res.error || 'Failed to change password. Please verify current password.',
        });
      }
    } catch (err: any) {
      setToast({
        isOpen: true,
        variant: 'error',
        title: 'Connection Error',
        message: err.message || 'Unable to connect to server. Please try again.',
      });
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Upper-right Pop-up Toast for all Backend Errors & Success */}
      <Toast
        isOpen={toast.isOpen}
        onClose={closeToast}
        variant={toast.variant}
        title={toast.title}
        message={toast.message}
        duration={toast.variant === 'success' ? 3500 : 6000}
      />

      {/* Header */}
      <PageHeader
        title="My Profile"
        description="Your authenticated account identity, workspace access, and security settings."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="text-slate-600 gap-2 hover:text-rose-600 hover:border-rose-200"
            >
              <LogOut className="w-4 h-4 text-slate-500" />
              <span>Sign out</span>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Card 1: My Identity (Fixed and Verified KYC Data) */}
        <Card className="h-full">
          <CardHeader
            title="My identity"
            action={
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <ShieldCheck className="w-4 h-4 text-[#0e4b3e]" />
                <span>KYC Verified</span>
              </div>
            }
          />
          <CardContent className="space-y-6">
            {/* Profile Avatar & Header */}
            <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
              <div className="w-16 h-16 rounded-full bg-[#e8f5ee] border-2 border-emerald-300 text-[#0e4b3e] font-bold text-xl flex items-center justify-center flex-shrink-0 shadow-sm">
                {userInitials}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl font-bold text-slate-900">{user?.name || 'Account Holder'}</h2>
                </div>
                <p className="text-sm text-slate-500">{user?.email || 'user@example.com'}</p>
              </div>
            </div>

            {/* Identity Table (Fixed and Verified KYC Data) */}
            <div className="space-y-4">
              <div
                className={cn(
                  'overflow-hidden rounded-lg border border-slate-200/90 transition-opacity',
                  isFetchingProfile && 'opacity-60'
                )}
              >
                <table className="min-w-full divide-y divide-slate-200/80 text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                        Identity field
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                        Profile value
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    <tr>
                      <td className="px-4 py-3 text-slate-600 font-medium">Full name</td>
                      <td className="px-4 py-3 text-slate-900 font-semibold">{user?.name || '—'}</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 text-slate-600 font-medium">Email address</td>
                      <td className="px-4 py-3 text-slate-900">{user?.email || '—'}</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 text-slate-600 font-medium">Mobile number</td>
                      <td className="px-4 py-3 text-slate-900 font-mono text-xs">
                        {user?.mobileNumber || '—'}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 text-slate-600 font-medium">PAN Number</td>
                      <td className="px-4 py-3 text-slate-900 font-mono text-xs font-semibold tracking-wider">
                        {user?.panNumber || user?.maskedPan || '—'}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 text-slate-600 font-medium">Joined date</td>
                      <td className="px-4 py-3 text-slate-600 text-xs">
                        {formattedJoinedDate}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
                <Lock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <span>Profile details are fixed and permanent. Account password can be changed in the adjacent card.</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Change Password */}
        <Card className="h-full">
          <CardHeader
            title="Change password"
            action={
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <KeyRound className="w-4 h-4 text-[#0e4b3e]" />
                <span>Security</span>
              </div>
            }
          />
          <CardContent className="space-y-4">
            <p className="text-xs text-slate-500 leading-relaxed">
              Ensure your account is using a strong password. You will need to provide your
              current password to confirm the change.
            </p>

            <form onSubmit={handleChangePassword} className="space-y-4" noValidate>
              <Input
                label="Current password"
                type="password"
                required
                disabled={isSavingPassword}
                value={currentPassword}
                onChange={(e) =>
                  handlePasswordFieldChange('currentPassword', e.target.value, setCurrentPassword)
                }
                error={passwordErrors.currentPassword}
                placeholder="Enter your current Password"
              />

              <Input
                label="New password"
                type="password"
                required
                disabled={isSavingPassword}
                value={newPassword}
                onChange={(e) =>
                  handlePasswordFieldChange('newPassword', e.target.value, setNewPassword)
                }
                error={passwordErrors.newPassword}
                helperText="At least 8 characters with letters & numbers."
                placeholder="Enter a New Password"
              />

              <Input
                label="Confirm new password"
                type="password"
                required
                disabled={isSavingPassword}
                value={confirmNewPassword}
                onChange={(e) =>
                  handlePasswordFieldChange(
                    'confirmNewPassword',
                    e.target.value,
                    setConfirmNewPassword
                  )
                }
                error={passwordErrors.confirmNewPassword}
                helperText="Re-enter your new password."
                placeholder="Re-enter your New Password"
              />

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSavingPassword}
                  className="gap-2 w-full sm:w-auto"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Update password</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ProfilePage;
