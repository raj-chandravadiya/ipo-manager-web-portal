import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { User, Role } from '@/types';
import {
  authApi,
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
  error?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
  user?: User;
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
  updateProfile: (data: UpdateProfilePayload) => Promise<UpdateProfileResult>;
  changePassword: (data: ChangePasswordPayload) => Promise<ChangePasswordResult>;
  refreshProfile: () => Promise<User | null>;
  logout: (isExpired?: boolean) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Pure in-memory state: NO localStorage, cookies, or browser persistence tools
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  // In-flight guard to prevent duplicate concurrent calls
  const isRefreshingRef = useRef(false);

  // Clear any existing legacy browser storage immediately on initial load
  useEffect(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // Storage access disabled or sandboxed
    }
  }, []);

  const logout = useCallback((isExpired = false) => {
    setUser(null);
    setToken(null);
    setAuthToken(null);
    if (isExpired) {
      setSessionExpired(true);
    }
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // Ignore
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

        // Store purely in memory
        setUser(loggedInUser);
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
          isActive: response.data.user.isActive ?? true,
          createdAt:
            typeof response.data.user.createdAt === 'string'
              ? response.data.user.createdAt
              : new Date().toISOString(),
        };

        const authToken = response.data.token;

        // Store purely in memory
        setUser(registeredUser);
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
