import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient, setInMemoryAccessToken } from '../services/api';
import type { BootstrapStatus, UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  bootstrapStatus: BootstrapStatus;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    role: 'student' | 'faculty';
    phone?: string;
    department?: string;
  }) => Promise<UserProfile>;
  setupInitialAdmin: (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    department?: string;
    passcode?: string;
  }) => Promise<UserProfile>;
  loginDemo: (role: 'student' | 'faculty') => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (payload: {
    full_name: string;
    phone: string;
    department: string;
  }) => Promise<UserProfile>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const DEFAULT_BOOTSTRAP: BootstrapStatus = {
  isSupabaseConfigured: false,
  needsAdminSetup: false,
  requiresAdminPasscode: false,
  demoEnabled: false,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus>(DEFAULT_BOOTSTRAP);

  const loadSessionAndBootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const [bootRes, sessionRes] = await Promise.all([
        apiClient.get('/auth/bootstrap-status'),
        apiClient.get('/auth/session'),
      ]);
      if (bootRes.data?.data) {
        setBootstrapStatus(bootRes.data.data);
      }
      const sessionData = sessionRes.data?.data;
      if (sessionData?.user && sessionData?.accessToken) {
        setInMemoryAccessToken(sessionData.accessToken);
        setUser(sessionData.user);
      } else {
        setInMemoryAccessToken(null);
        setUser(null);
      }
    } catch {
      setInMemoryAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSessionAndBootstrap();
  }, [loadSessionAndBootstrap]);

  const login = async (email: string, password: string) => {
    const res = await apiClient.post('/auth/login', { email, password });
    const { user: nextUser, accessToken } = res.data.data;
    setInMemoryAccessToken(accessToken);
    setUser(nextUser);
    return nextUser as UserProfile;
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    password: string;
    role: 'student' | 'faculty';
    phone?: string;
    department?: string;
  }) => {
    const res = await apiClient.post('/auth/register', payload);
    const { user: nextUser, accessToken } = res.data.data;
    setInMemoryAccessToken(accessToken);
    setUser(nextUser);
    return nextUser as UserProfile;
  };

  const setupInitialAdmin = async (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    department?: string;
    passcode?: string;
  }) => {
    const res = await apiClient.post('/auth/setup-admin', payload);
    const { user: nextUser, accessToken } = res.data.data;
    setInMemoryAccessToken(accessToken);
    setUser(nextUser);
    setBootstrapStatus((prev) => ({ ...prev, needsAdminSetup: false }));
    return nextUser as UserProfile;
  };

  const loginDemo = async (role: 'student' | 'faculty') => {
    const res = await apiClient.post('/auth/demo', { role });
    const { user: nextUser, accessToken } = res.data.data;
    setInMemoryAccessToken(accessToken);
    setUser(nextUser);
    return nextUser as UserProfile;
  };

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      setInMemoryAccessToken(null);
      setUser(null);
    }
  };

  const refreshUser = async () => {
    const res = await apiClient.get('/auth/me');
    setUser(res.data.data);
  };

  const updateProfile = async (payload: {
    full_name: string;
    phone: string;
    department: string;
  }) => {
    const res = await apiClient.put('/auth/me', payload);
    setUser(res.data.data);
    return res.data.data as UserProfile;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        bootstrapStatus,
        login,
        register,
        setupInitialAdmin,
        loginDemo,
        logout,
        refreshUser,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
