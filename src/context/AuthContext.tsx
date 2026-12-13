import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { User, Role } from '@/types';
import {
  authApi,
  AUTH_USER_STORAGE_KEY,
  setAuthToken,
  getAuthToken,
  registerUnauthorizedHandler,
  type RegisterPayload,
  type ApiError,
  type UpdateProfilePayload,
  type ChangePasswordPayload,
} from '@/services/api';

export interface RegisterResult {
  success: boolean;
  requiresVerification?: boolean;
  email?: string;
  expiresInMinutes?: number;
  error?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
  user?: User;
}

export interface ResendOtpResult {
  success: boolean;
  expiresInMinutes?: number;
  error?: string;
  code?: string;
}

export interface LoginResult {
  success: boolean;
  error?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
  user?: User;
}

export interface UpdateProfileResult {
  success: boolean;
  error?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
  user?: User;
}

export interface ChangePasswordResult {
  success: boolean;
  error?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  sessionExpired: boolean;
  resetSessionExpired: () => void;
  login: (email: string, password: string) => Promise<LoginResult>;
  register: (data: RegisterPayload) => Promise<RegisterResult>;
  verifyEmailOtp: (email: string, otp: string) => Promise<LoginResult>;
  resendEmailOtp: (email: string) => Promise<ResendOtpResult>;
  forgotPassword: (email: string) => Promise<ResendOtpResult>;
  resetPassword: (email: string, otp: string, newPassword: string) => Promise<ChangePasswordResult>;
  updateProfile: (data: UpdateProfilePayload) => Promise<UpdateProfileResult>;
  changePassword: (data: ChangePasswordPayload) => Promise<ChangePasswordResult>;
  refreshProfile: () => Promise<User | null>;
  logout: (isExpired?: boolean) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const readStoredUser = (): User | null => {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(AUTH_USER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
};

const writeStoredUser = (nextUser: User | null): void => {
  try {
    if (typeof window === 'undefined') return;
    if (nextUser) {
      window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(nextUser));
    } else {
      window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
    }
  } catch {
    // Storage access disabled or sandboxed
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialToken = getAuthToken();
  const [user, setUser] = useState<User | null>(() => (initialToken ? readStoredUser() : null));
  const [token, setToken] = useState<string | null>(() => initialToken);
  const [sessionExpired, setSessionExpired] = useState(false);

  // In-flight guard to prevent duplicate concurrent calls
  const isRefreshingRef = useRef(false);

  const logout = useCallback((isExpired = false) => {
    setUser(null);
    setToken(null);
    setAuthToken(null);
    writeStoredUser(null);
    if (isExpired) {
      setSessionExpired(true);
    }
  }, []);

  // Hook into axios interceptor: 401 Unauthorized from backend automatically logs user out
  // Token validity & expiration are strictly verified by backend on each API request
  useEffect(() => {
    registerUnauthorizedHandler(() => {
      logout(true);
    });
    return () => {
      registerUnauthorizedHandler(null);
    };
  }, [logout]);

  const resetSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  // Profile refresh: called on explicit user interaction (e.g. clicking My Profile button)
  const refreshProfile = useCallback(async (): Promise<User | null> => {
    if (isRefreshingRef.current) return null;

    try {
      const currentToken = getAuthToken();
      if (!currentToken) return null;

      isRefreshingRef.current = true;
      const response = await authApi.getMe();
      if (response && response.success && response.data) {
        const freshUser: User = {
          ...response.data,
          role: (response.data.role as Role) || 'USER',
          panNumber: response.data.panNumber,
          createdAt:
            typeof response.data.createdAt === 'string'
              ? response.data.createdAt
              : new Date().toISOString(),
        };
        setUser(freshUser);
        writeStoredUser(freshUser);
        return freshUser;
      }
      return null;
    } catch (err) {
      console.warn('Failed to sync profile from backend:', err);
      throw err;
    } finally {
      isRefreshingRef.current = false;
    }
  }, []);

  // Validate stored token on initial mount & schedule proactive auto-logout when JWT expires
  useEffect(() => {
    if (!token) return;

    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    try {
      const payloadSegment = token.split('.')[1];
      if (payloadSegment) {
        const base64 = payloadSegment.replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
        const decoded = JSON.parse(atob(padded)) as { exp?: number };
        if (typeof decoded?.exp === 'number') {
          const remainingMs = decoded.exp * 1000 - Date.now();
          if (remainingMs <= 0) {
            logout(true);
            return;
          }
          // Cap timeout to 32-bit signed max (~24.8 days) to prevent immediate firing on very long tokens
          const safeDelay = Math.min(remainingMs, 2_147_483_647);
          timeoutId = setTimeout(() => {
            logout(true);
          }, safeDelay);
        }
      }
    } catch {
      // Ignore client-side decode failure; backend verification remains authoritative
    }

    void refreshProfile().catch(() => {
      // 401 is handled by registerUnauthorizedHandler; ignore transient network errors
    });

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [token, refreshProfile, logout]);

  /**
   * Authenticate existing user via backend /api/v1/auth/login
   */
  const login = async (email: string, password: string): Promise<LoginResult> => {
    try {
      const trimmedEmail = email.trim().toLowerCase();
      const response = await authApi.login({
        email: trimmedEmail,
        password,
      });

      if (response && response.success && response.data) {
        const loggedInUser: User = {
          id: response.data.user.id,
          name: response.data.user.name,
          email: response.data.user.email,
          role: (response.data.user.role as Role) || 'USER',
          mobileNumber: response.data.user.mobileNumber,
          maskedPan: response.data.user.maskedPan,
          panNumber: response.data.user.panNumber,
          isActive: response.data.user.isActive ?? true,
          createdAt:
            typeof response.data.user.createdAt === 'string'
              ? response.data.user.createdAt
              : new Date().toISOString(),
        };

        const authToken = response.data.token;

        setUser(loggedInUser);
        writeStoredUser(loggedInUser);
        setToken(authToken);
        setAuthToken(authToken);
        setSessionExpired(false);

        return {
          success: true,
          user: loggedInUser,
        };
      }

      return {
        success: false,
        error: response?.message || 'Login failed. Please check your credentials.',
      };
    } catch (err: any) {
      console.error('Login API error:', err);
      const apiError = err as ApiError;
      const fieldErrors: Record<string, string> = {};

      if (apiError.details && Array.isArray(apiError.details)) {
        apiError.details.forEach((item) => {
          if (item.field) {
            fieldErrors[item.field] = item.message;
          }
        });
      }

      return {
        success: false,
        error: apiError.message || 'Invalid email or password. Please try again.',
        code: apiError.code,
        fieldErrors,
      };
    }
  };

  /**
   * Register new user via backend /api/v1/auth/register
   */
  const register = async (data: RegisterPayload): Promise<RegisterResult> => {
    try {
      const response = await authApi.register({
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        password: data.password,
        panNumber: data.panNumber.trim().toUpperCase(),
        mobileNumber: data.mobileNumber.trim(),
      });

      if (response && response.success && response.data) {
        const registeredUser: User = {
          id: response.data.user.id,
          name: response.data.user.name,
          email: response.data.user.email,
          role: (response.data.user.role as Role) || 'USER',
          mobileNumber: response.data.user.mobileNumber,
          maskedPan:
            response.data.user.maskedPan ||
            `${data.panNumber.substring(0, 5)}****${data.panNumber.substring(9)}`,
          panNumber: data.panNumber.trim().toUpperCase(),
          isActive: response.data.user.isActive ?? false,
          createdAt:
            typeof response.data.user.createdAt === 'string'
              ? response.data.user.createdAt
              : new Date().toISOString(),
        };

        if (response.data.requiresVerification || !response.data.token) {
          return {
            success: true,
            requiresVerification: true,
            email: response.data.email || registeredUser.email,
            expiresInMinutes: response.data.expiresInMinutes ?? 10,
            user: registeredUser,
          };
        }

        const authToken = response.data.token;

        setUser(registeredUser);
        writeStoredUser(registeredUser);
        setToken(authToken);
        setAuthToken(authToken);
        setSessionExpired(false);

        return {
          success: true,
          user: registeredUser,
        };
      }

      return {
        success: false,
        error: response?.message || 'Registration failed. Unexpected response from server.',
      };
    } catch (err: any) {
      console.error('Registration API error:', err);
      const apiError = err as ApiError;
      const fieldErrors: Record<string, string> = {};

      // 1. Map celebrate / Joi validation error details from backend
      if (apiError.details && Array.isArray(apiError.details)) {
        apiError.details.forEach((item) => {
          if (item.field) {
            fieldErrors[item.field] = item.message;
          }
        });
      }

      // 2. Map domain conflict error codes directly to matching form fields
      if (apiError.code === 'DUPLICATE_EMAIL') {
        fieldErrors.email = apiError.message;
      } else if (apiError.code === 'DUPLICATE_PAN') {
        fieldErrors.panNumber = apiError.message;
      } else if (apiError.code === 'DUPLICATE_MOBILE') {
        fieldErrors.mobileNumber = apiError.message;
      }

      return {
        success: false,
        error: apiError.message || 'Registration failed. Please check your details and try again.',
        code: apiError.code,
        fieldErrors,
      };
    }
  };

  /**
   * Verify 6-digit email OTP, activate user, and authenticate session
   */
  const verifyEmailOtp = async (email: string, otp: string): Promise<LoginResult> => {
    try {
      const response = await authApi.verifyEmailOtp({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });

      if (response && response.success && response.data) {
        const verifiedUser: User = {
          id: response.data.user.id,
          name: response.data.user.name,
          email: response.data.user.email,
          role: (response.data.user.role as Role) || 'USER',
          mobileNumber: response.data.user.mobileNumber,
          maskedPan: response.data.user.maskedPan,
          panNumber: response.data.user.panNumber,
          isActive: response.data.user.isActive ?? true,
          createdAt:
            typeof response.data.user.createdAt === 'string'
              ? response.data.user.createdAt
              : new Date().toISOString(),
        };

        const authToken = response.data.token;
        setUser(verifiedUser);
        writeStoredUser(verifiedUser);
        setToken(authToken);
        setAuthToken(authToken);
        setSessionExpired(false);

        return {
          success: true,
          user: verifiedUser,
        };
      }

      return {
        success: false,
        error: response?.message || 'OTP verification failed.',
      };
    } catch (err: any) {
      const apiError = err as ApiError;
      return {
        success: false,
        error: apiError.message || 'Invalid verification code. Please try again.',
        code: apiError.code,
      };
    }
  };

  /**
   * Resend 6-digit verification OTP to user's email
   */
  const resendEmailOtp = async (email: string): Promise<ResendOtpResult> => {
    try {
      const response = await authApi.resendEmailOtp({
        email: email.trim().toLowerCase(),
      });

      if (response && response.success) {
        return {
          success: true,
          expiresInMinutes: response.data?.expiresInMinutes ?? 10,
        };
      }

      return {
        success: false,
        error: response?.message || 'Failed to resend verification code.',
      };
    } catch (err: any) {
      const apiError = err as ApiError;
      return {
        success: false,
        error: apiError.message || 'Unable to resend verification code right now.',
        code: apiError.code,
      };
    }
  };

  /**
   * Send 6-digit forgot password OTP to user's email
   */
  const forgotPassword = async (email: string): Promise<ResendOtpResult> => {
    try {
      const response = await authApi.forgotPassword({
        email: email.trim().toLowerCase(),
      });

      if (response && response.success) {
        return {
          success: true,
          expiresInMinutes: response.data?.expiresInMinutes ?? 10,
        };
      }

      return {
        success: false,
        error: response?.message || 'Unable to send password reset code.',
      };
    } catch (err: any) {
      const apiError = err as ApiError;
      return {
        success: false,
        error: apiError.message || 'Unable to send password reset code right now.',
        code: apiError.code,
      };
    }
  };

  /**
   * Verify forgot-password email OTP and set new password
   */
  const resetPassword = async (
    email: string,
    otp: string,
    newPassword: string,
  ): Promise<ChangePasswordResult> => {
    try {
      const response = await authApi.resetPassword({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        newPassword,
      });

      if (response && response.success) {
        return { success: true };
      }

      return {
        success: false,
        error: response?.message || 'Failed to reset password.',
      };
    } catch (err: any) {
      const apiError = err as ApiError;
      const fieldErrors: Record<string, string> = {};
      if (apiError.details && Array.isArray(apiError.details)) {
        apiError.details.forEach((item) => {
          if (item.field) {
            fieldErrors[item.field] = item.message;
          }
        });
      }

      return {
        success: false,
        error: apiError.message || 'Unable to reset password right now.',
        code: apiError.code,
        fieldErrors,
      };
    }
  };

  /**
   * Update Profile details via backend PUT /api/v1/auth/profile
   */
  const updateProfile = async (data: UpdateProfilePayload): Promise<UpdateProfileResult> => {
    try {
      const response = await authApi.updateProfile({
        name: data.name.trim(),
        mobileNumber: data.mobileNumber.trim(),
      });

      if (response && response.success && response.data) {
        const updatedUser: User = {
          ...response.data,
          role: (response.data.role as Role) || (user?.role || 'USER'),
          panNumber: response.data.panNumber || user?.panNumber,
          createdAt:
            typeof response.data.createdAt === 'string'
              ? response.data.createdAt
              : (user?.createdAt || new Date().toISOString()),
        };

        setUser(updatedUser);
        writeStoredUser(updatedUser);
        return { success: true, user: updatedUser };
      }

      return {
        success: false,
        error: response?.message || 'Failed to update profile.',
      };
    } catch (err: any) {
      console.error('Update profile API error:', err);
      const apiError = err as ApiError;
      const fieldErrors: Record<string, string> = {};

      if (apiError.details && Array.isArray(apiError.details)) {
        apiError.details.forEach((item) => {
          if (item.field) {
            fieldErrors[item.field] = item.message;
          }
        });
      }

      if (apiError.code === 'DUPLICATE_MOBILE') {
        fieldErrors.mobileNumber = apiError.message;
      }

      return {
        success: false,
        error: apiError.message || 'Failed to update profile.',
        code: apiError.code,
        fieldErrors,
      };
    }
  };

  /**
   * Change user password via backend PUT /api/v1/auth/change-password
   */
  const changePassword = async (data: ChangePasswordPayload): Promise<ChangePasswordResult> => {
    try {
      const response = await authApi.changePassword(data);
      if (response && response.success) {
        return { success: true };
      }
      return {
        success: false,
        error: response?.message || 'Failed to change password.',
      };
    } catch (err: any) {
      console.error('Change password API error:', err);
      const apiError = err as ApiError;
      const fieldErrors: Record<string, string> = {};

      if (apiError.details && Array.isArray(apiError.details)) {
        apiError.details.forEach((item) => {
          if (item.field) {
            fieldErrors[item.field] = item.message;
          }
        });
      }

      if (apiError.code === 'INVALID_CURRENT_PASSWORD') {
        fieldErrors.currentPassword = apiError.message;
      }

      return {
        success: false,
        error: apiError.message || 'Failed to change password.',
        code: apiError.code,
        fieldErrors,
      };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user && !!token,
        sessionExpired,
        resetSessionExpired,
        login,
        register,
        verifyEmailOtp,
        resendEmailOtp,
        forgotPassword,
        resetPassword,
        updateProfile,
        changePassword,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
