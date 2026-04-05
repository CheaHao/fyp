'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { UserRole } from '@valuetrack/shared-types';
import { apiClient, clearTokens, loadTokens, setTokens, getAccessToken } from '@/lib/api-client';
import { hasMinRole } from '@/lib/permissions';

interface User {
  userId: string;
  email: string;
  role: UserRole;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isManager: boolean;
  isStaff: boolean;
  hasMinRole: (minRole: UserRole) => boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (email: string, password: string, verificationCode: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadTokens();
    const token = getAccessToken();
    if (token) {
      apiClient
        .get<User>('/auth/profile')
        .then((res) => setUser(res))
        .catch(() => {
          clearTokens();
          setUser(null);
        })
        .finally(() => setIsLoading(false));
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const res = await apiClient.post<{
      accessToken: string;
      refreshToken: string;
      user: User;
    }>('/auth/login', { email, password });
    setTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (email: string, password: string, verificationCode: string): Promise<User> => {
      await apiClient.post('/auth/register', { email, password, verificationCode });
      return login(email, password);
    },
    [login],
  );

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
    window.location.href = '/login';
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: !!user,
      isAdmin: user?.role === UserRole.ADMIN,
      isManager: hasMinRole(user?.role, UserRole.MANAGER),
      isStaff: hasMinRole(user?.role, UserRole.STAFF),
      hasMinRole: (minRole: UserRole) => hasMinRole(user?.role, minRole),
      login,
      register,
      logout,
    }),
    [user, isLoading, login, register, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
