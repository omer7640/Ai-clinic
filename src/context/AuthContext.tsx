import React, { createContext, useCallback, useContext, useState } from 'react';
import { apiRequest, setAuthToken } from '../services/api';
import type { Clinic, SafeUser } from '../types';

interface AuthContextValue {
  user: SafeUser | null;
  clinic: Clinic | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    clinicName: string;
    ownerName: string;
    email: string;
    password: string;
    phone?: string;
    city?: string;
    country?: string;
  }) => Promise<void>;
  loginDemo: (userId: string) => Promise<void>;
  refreshClinic: () => Promise<void>;
  setClinic: (c: Clinic) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [clinic, setClinic] = useState<Clinic | null>(null);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: SafeUser; clinic: Clinic | null }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    setClinic(res.clinic);
  }, []);

  const register = useCallback(
    async (payload: {
      clinicName: string;
      ownerName: string;
      email: string;
      password: string;
      phone?: string;
      city?: string;
      country?: string;
    }) => {
      const res = await apiRequest<{ token: string; user: SafeUser; clinic: Clinic }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      setUser(res.user);
      setClinic(res.clinic);
    },
    []
  );

  const loginDemo = useCallback(async (userId: string) => {
    const res = await apiRequest<{ token: string; user: SafeUser; clinic: Clinic | null }>('/api/auth/demo-session', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    setClinic(res.clinic);
  }, []);

  const refreshClinic = useCallback(async () => {
    const res = await apiRequest<{ clinic: Clinic | null }>('/api/clinics/current');
    setClinic(res.clinic);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error during logout
    }
    setAuthToken(null);
    setUser(null);
    setClinic(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        clinic,
        isAuthenticated: Boolean(user),
        login,
        register,
        loginDemo,
        refreshClinic,
        setClinic,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
