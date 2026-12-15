import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onUnauthorized } from '../api/httpClient';
import { demoService, type DemoGoogleScenario } from '../api/services/demoService';
import { userService } from '../api/services';
import { ROLE, type UserRole } from '../constants/roleConstants';
import { User } from '../interfaces/velica.interfaces';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface LoginResult {
  status: 'SUCCESS' | 'PENDING' | 'REJECTED' | 'SUSPENDED';
  user: User;
  role?: UserRole;
  reason?: string;
}

interface AuthContextValue {
  user: User | null;
  role: UserRole | null;
  status: AuthStatus;
  refreshSession: () => Promise<User | null>;
  login: (credentials: { usernameOrEmail: string; password?: string }) => Promise<LoginResult>;
  logout: () => Promise<void>;
  enterDemoRole: (role: UserRole) => Promise<User>;
  signInWithGoogleDemo: (scenario: DemoGoogleScenario) => Promise<'REGISTER' | 'SUCCESS'>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const refreshSession = useCallback(async () => {
    try {
      const sessionUser = await userService.fetchSessionUser();
      setUser(sessionUser);
      setStatus(sessionUser ? 'authenticated' : 'unauthenticated');
      return sessionUser;
    } catch {
      setUser(null);
      setStatus('unauthenticated');
      return null;
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    return onUnauthorized(() => {
      setUser(null);
      setStatus('unauthenticated');
    });
  }, []);

  const login = useCallback(async (credentials: { usernameOrEmail: string; password?: string }) => {
    const result = await userService.login(credentials);
    if (result.status === 'SUCCESS') {
      setUser(result.user);
      setStatus('authenticated');
    }
    return result;
  }, []);

  const logout = useCallback(async () => {
    await userService.logout();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const enterDemoRole = useCallback(async (role: UserRole) => {
    const demoUser = await demoService.enterRole(role);
    setUser(demoUser);
    setStatus('authenticated');
    return demoUser;
  }, []);

  const signInWithGoogleDemo = useCallback(async (scenario: DemoGoogleScenario) => {
    const outcome = await demoService.signInWithGoogle(scenario);
    if (outcome === 'SUCCESS') {
      await refreshSession();
    }
    return outcome;
  }, [refreshSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role: user?.role ?? null,
      status,
      refreshSession,
      login,
      logout,
      enterDemoRole,
      signInWithGoogleDemo,
    }),
    [user, status, refreshSession, login, logout, enterDemoRole, signInWithGoogleDemo]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}

export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) {
    throw new Error('useCurrentUser called without an authenticated session');
  }
  return user;
}

export function getDefaultHomeForRole(role?: UserRole | null): string {
  if (!role) return '/auth/login';
  if (role === ROLE.ADMIN) return '/admin/dashboard';
  if (role === ROLE.STUDENT) return '/student/classes';
  return '/teacher/classes';
}
