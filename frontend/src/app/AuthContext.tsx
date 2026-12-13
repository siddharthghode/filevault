import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { authApi } from "@/api/auth";
import { registerAuthExpiredHandler, setAccessToken } from "@/api/client";
import { type UserAccount } from "@/types/api";

interface AuthContextValue {
  user: UserAccount | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  loginWithGoogle: (credential: string) => Promise<UserAccount>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<UserAccount | null>>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const queryClient = useQueryClient();

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    registerAuthExpiredHandler(clearSession);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const res = await authApi.refreshSession();
        if (!active) return;
        setAccessToken(res.access);
        setUser(res.user);
      } catch {
        if (!active) return;
        setAccessToken(null);
        setUser(null);
      } finally {
        if (active) setIsInitializing(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const loginWithGoogle = useCallback(async (credential: string) => {
    const res = await authApi.googleLogin(credential);
    setAccessToken(res.access);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const fresh = await authApi.getMe();
    setUser(fresh);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isInitializing,
        loginWithGoogle,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
