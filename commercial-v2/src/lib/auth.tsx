import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { User } from "../types";
import { get, post } from "./api";

type AuthState = {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    try {
      const data = await get<{ user: User | null }>("/api/auth/me");
      setUser(data.user);
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    await post("/api/auth/logout");
    setUser(null);
  }

  useEffect(() => { const onFocus=()=>{void refresh().catch(()=>{})};onFocus();window.addEventListener("focus",onFocus);return()=>window.removeEventListener("focus",onFocus); }, []);
  const value = useMemo(() => ({ user, loading, refresh, logout }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider ausente.");
  return value;
}
