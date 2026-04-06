import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { router } from 'expo-router';
import {
  apiClient,
  loadTokens,
  setTokens,
  clearTokens,
  getAccessToken,
  ApiError,
} from '@/lib/api-client';
import { registerForPushNotifications, registerDeviceToken } from '@/lib/notifications';
import type { AuthUser, LoginResponse } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, verificationCode: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Register device for push notifications after authentication
  const setupPushNotifications = useCallback(async () => {
    try {
      const token = await registerForPushNotifications();
      if (token) {
        await registerDeviceToken(token);
      }
    } catch {
      // Non-critical — don't block the user
    }
  }, []);

  // Restore session on mount
  useEffect(() => {
    (async () => {
      try {
        await loadTokens();
        if (getAccessToken()) {
          const res = await apiClient.get<AuthUser>('/auth/profile');
          setUser(res);
          setupPushNotifications();
        }
      } catch {
        await clearTokens();
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiClient.post<LoginResponse>('/auth/login', {
        email,
        password,
      });
      await setTokens(res.accessToken, res.refreshToken);
      setUser(res.user);
      setupPushNotifications();
    },
    [setupPushNotifications],
  );

  const register = useCallback(
    async (email: string, password: string, verificationCode: string) => {
      await apiClient.post('/auth/register', { email, password, verificationCode });
      // Auto-login after registration
      await login(email, password);
    },
    [login],
  );

  const logout = useCallback(async () => {
    await clearTokens();
    setUser(null);
    router.replace('/(auth)/login');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
