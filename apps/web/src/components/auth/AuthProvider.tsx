"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { AuthUserSummary } from "@twiggy/contracts";
import { authApi } from "../../lib/api";

interface AuthState {
  user: AuthUserSummary | null;
  profileComplete: boolean;
  loading: boolean;
  refreshSession: () => Promise<void>;
  setAuthenticatedSession: (user: AuthUserSummary, profileComplete: boolean) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [profileComplete, setProfileComplete] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const data = await authApi.me();
      setUser(data.user);
      setProfileComplete(data.profileComplete);
    } catch {
      setUser(null);
      setProfileComplete(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const setAuthenticatedSession = useCallback(
    (nextUser: AuthUserSummary, nextProfileComplete: boolean) => {
      setUser(nextUser);
      setProfileComplete(nextProfileComplete);
      setLoading(false);
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setProfileComplete(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profileComplete,
        loading,
        refreshSession,
        setAuthenticatedSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
