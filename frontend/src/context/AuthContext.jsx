import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAuthToken } from '../services/api';

const AuthContext = createContext(null);

export function getHomePathForRole(role) {
  if (role === 'ADMIN') return '/admin';
  if (role === 'STAFF') return '/staff';
  return '/dashboard';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [setupAvailable, setSetupAvailable] = useState(false);

  const hydrate = useCallback(async () => {
    try {
      const [statusResp, profileResp] = await Promise.allSettled([
        api.getSetupStatus(),
        api.getProfile(),
      ]);
      if (statusResp.status === 'fulfilled') {
        setSetupAvailable(Boolean(statusResp.value?.setup_available));
      }
      if (profileResp.status === 'fulfilled') {
        setUser(profileResp.value);
      } else {
        setUser(null);
        setAuthToken(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const login = useCallback(async (email, password) => {
    const data = await api.login({ email, password });
    setAuthToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await api.register(payload);
    setAuthToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const setupAdmin = useCallback(async (payload) => {
    const data = await api.setupAdmin(payload);
    setAuthToken(data.token);
    setUser(data.user);
    setSetupAvailable(false);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await api.getProfile();
    setUser(profile);
    return profile;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        setupAvailable,
        login,
        register,
        setupAdmin,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
