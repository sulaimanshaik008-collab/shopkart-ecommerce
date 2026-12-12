import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthUser } from '../types';
import { authService, RegisterPayload } from '../services/authService';
import { customerService, UpdateProfilePayload } from '../services/customerService';
import {
  IS_MOCK_MODE,
  normalizeAxiosError,
  setUnauthorizedHandler,
} from '../services/apiClient';
import { MappedAuthSession } from '../services/mappers';
import { clearAuthToken, hasAuthToken } from '../services/tokenStorage';

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  authError: string | null;
  sessionRestoreFailed: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (data: RegisterPayload) => Promise<MappedAuthSession>;
  logout: () => void;
  refreshUser: () => Promise<AuthUser | null>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<AuthUser>;
  retrySessionRestore: () => Promise<void>;
  clearAuthError: () => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Deduplicates simultaneous `/auth/me` calls on startup (including React 19 StrictMode).
let inFlightMeRequest: Promise<AuthUser> | null = null;

function fetchCurrentUserDeduplicated(): Promise<AuthUser> {
  if (!inFlightMeRequest) {
    inFlightMeRequest = authService.getCurrentUser().finally(() => {
      inFlightMeRequest = null;
    });
  }
  return inFlightMeRequest;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const shouldRestoreOnBoot = !IS_MOCK_MODE && hasAuthToken();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(shouldRestoreOnBoot);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionRestoreFailed, setSessionRestoreFailed] = useState<boolean>(false);
  const isMountedRef = useRef(true);

  const restoreSession = useCallback(async () => {
    if (IS_MOCK_MODE || !hasAuthToken()) {
      if (isMountedRef.current) {
        setUser(null);
        setSessionRestoreFailed(false);
        setIsLoading(false);
      }
      return;
    }

    if (isMountedRef.current) {
      setIsLoading(true);
      setAuthError(null);
      setSessionRestoreFailed(false);
    }

    try {
      const currentUser = await fetchCurrentUserDeduplicated();
      if (isMountedRef.current) {
        setUser(currentUser);
        setAuthError(null);
        setSessionRestoreFailed(false);
      }
    } catch (error) {
      const apiError = normalizeAxiosError(error);
      if (apiError.status === 401 || apiError.status === 403) {
        clearAuthToken();
        if (isMountedRef.current) {
          setUser(null);
          setSessionRestoreFailed(false);
          setAuthError(null);
        }
      } else if (isMountedRef.current) {
        setUser(null);
        setSessionRestoreFailed(true);
        setAuthError(apiError.message);
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;

    setUnauthorizedHandler(() => {
      clearAuthToken();
      if (isMountedRef.current) {
        setUser(null);
        setSessionRestoreFailed(false);
        setAuthError('Your session has expired. Please sign in again.');
      }
    });

    void restoreSession();

    return () => {
      isMountedRef.current = false;
      setUnauthorizedHandler(null);
    };
  }, [restoreSession]);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    setAuthError(null);
    setSessionRestoreFailed(false);
    try {
      const session = await authService.login(email, password);
      setUser(session.user);
      return session.user;
    } catch (error) {
      const apiError = normalizeAxiosError(error);
      setAuthError(apiError.message);
      throw apiError;
    }
  }, []);

  const register = useCallback(async (data: RegisterPayload): Promise<MappedAuthSession> => {
    setAuthError(null);
    setSessionRestoreFailed(false);
    try {
      const session = await authService.register(data);
      if (session.token || IS_MOCK_MODE) {
        setUser(session.user);
      }
      return session;
    } catch (error) {
      const apiError = normalizeAxiosError(error);
      setAuthError(apiError.message);
      throw apiError;
    }
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
    setAuthError(null);
    setSessionRestoreFailed(false);
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    if (IS_MOCK_MODE || !hasAuthToken()) {
      return user;
    }

    const latestUser = await fetchCurrentUserDeduplicated();
    if (isMountedRef.current) {
      setUser(latestUser);
      setSessionRestoreFailed(false);
    }
    return latestUser;
  }, [user]);

  const updateProfile = useCallback(
    async (payload: UpdateProfilePayload): Promise<AuthUser> => {
      if (!user) {
        throw new Error('You must be signed in to update your profile.');
      }

      if (IS_MOCK_MODE) {
        const nextUser: AuthUser = {
          ...user,
          name: payload.fullName.trim(),
          phone: payload.phone?.trim() || undefined,
          avatarUrl: payload.avatarUrl?.trim() || undefined,
        };
        setUser(nextUser);
        return nextUser;
      }

      const updatedUser = await customerService.updateMyProfile(user.id, payload);
      if (isMountedRef.current) {
        setUser(updatedUser);
      }
      return updatedUser;
    },
    [user]
  );

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'ADMIN',
      isLoading,
      authError,
      sessionRestoreFailed,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
      retrySessionRestore: restoreSession,
      clearAuthError,
    }),
    [
      user,
      isLoading,
      authError,
      sessionRestoreFailed,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
      restoreSession,
      clearAuthError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
