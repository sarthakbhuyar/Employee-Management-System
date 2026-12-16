import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { setAuthToken, setUnauthorizedHandler } from '../services/api.ts';
import { authService } from '../services/authService.ts';
import type { AuthUser } from '../types/ems.ts';

export type ToastType = 'success' | 'error' | 'info';
export type ThemeMode = 'light' | 'dark';

export interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  theme: ThemeMode;
  toggleTheme: () => void;
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastType) => void;
  dismissToast: (id: number) => void;
  login: (email: string, password: string) => Promise<AuthUser>;
  bootstrapAdmin: (username: string, email: string, password: string) => Promise<AuthUser>;
  registerEmployee: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('peoplecore_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('peoplecore_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      showToast('Session expired. Please sign in again.', 'error');
    });
  }, [logout, showToast]);

  const applyAuth = useCallback((nextToken: string, nextUser: AuthUser) => {
    setAuthToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await authService.login({ email, password });
      return applyAuth(res.token, res.user);
    },
    [applyAuth]
  );

  const bootstrapAdmin = useCallback(
    async (username: string, email: string, password: string) => {
      const res = await authService.bootstrapAdmin({ username, email, password });
      return applyAuth(res.token, res.user);
    },
    [applyAuth]
  );

  const registerEmployee = useCallback(
    async (email: string, password: string) => {
      const res = await authService.registerEmployee({ email, password });
      return applyAuth(res.token, res.user);
    },
    [applyAuth]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isAdmin: user?.role === 'ADMIN',
        theme,
        toggleTheme,
        toasts,
        showToast,
        dismissToast,
        login,
        bootstrapAdmin,
        registerEmployee,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
