import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getToken, setToken } from '../lib/api';

export type UserRole = 'public_user' | 'collection_worker' | 'facility_manager' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  address?: string;
  neighborhood?: string;
  organization?: string;
  points: number;
  is_demo?: number;
  created_at?: string;
}

export interface Badge {
  slug: string;
  name: string;
  description: string;
  icon: string;
  awarded_at: string;
}

interface AuthContextValue {
  user: User | null;
  badges: Badge[];
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: Record<string, string>) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setBadges([]);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ user: User; badges: Badge[] }>('/auth/me');
      setUser(data.user);
      setBadges(data.badges || []);
    } catch {
      setToken(null);
      setUser(null);
      setBadges([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setToken(data.token);
    setUser(data.user);
    await refreshUser();
    return data.user;
  };

  const register = async (payload: Record<string, string>) => {
    const data = await apiFetch<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setToken(data.token);
    setUser(data.user);
    await refreshUser();
    return data.user;
  };

  const logout = async () => {
    try {
      if (getToken()) await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setToken(null);
    setUser(null);
    setBadges([]);
  };

  return (
    <AuthContext.Provider value={{ user, badges, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
