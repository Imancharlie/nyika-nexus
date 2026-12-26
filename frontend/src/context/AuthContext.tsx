import { inform } from "@/lib/warn";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, setAuthLostHandler, tokens } from "@/lib/api";
import { dropPush } from "@/lib/push";
import { dropCache, setCacheOwner } from "@/lib/cache";
import { useLanguage } from "@/i18n/LanguageContext";
import { useQueryClient } from "@tanstack/react-query";

export type User = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  phoneVerified: boolean;
  region: string;
  location: string;
  language: "sw" | "en";
  avatar: string;
  isStaff: boolean;
  role: "" | "manager" | "agronomist" | "pilot" | "finance";
  dateJoined: string;
};

/** Last known profile, so a farmer opening the app with no signal is not thrown out. */
const CACHE = "agrimika_user";
const cached = (): User | null => { try { return JSON.parse(localStorage.getItem(CACHE) ?? "null") as User | null; } catch { return null; } };

export type AuthPayload = { access: string; refresh: string; user: User };

export type PendingVerification = {
  requiresVerification?: boolean;
  code?: string;
  phone: string;
  phoneMasked: string;
  resendIn: number;
};

type AuthValue = {
  user: User | null;
  loading: boolean;
  acceptAuth: (payload: AuthPayload) => User;
  setUser: (user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => Boolean(tokens.get()));
  const queryClient = useQueryClient();
  const { lang, setLang } = useLanguage();

  const logout = useCallback(() => {
    // The next person to use this phone must not receive this person's messages.
    void dropPush(tokens.get()?.access);
    tokens.set(null);
    localStorage.removeItem(CACHE);
    dropCache();
    localStorage.removeItem("agrimika-farm-draft");
    setUser(null);
    queryClient.clear();
    inform(lang === "en" ? "You are signed out" : "Umetoka kwenye akaunti", lang === "en" ? "Your account is closed on this phone. Sign in again any time." : "Akaunti yako imefungwa kwenye simu hii. Unaweza kuingia tena wakati wowote.");
  }, [queryClient, lang]);

  const refreshUser = useCallback(async () => {
    if (!tokens.get()) return;
    try {
      setUser(await api.get<User>("/auth/me/"));
    } catch {
      // A rejected login already cleared the tokens (see api.ts). With tokens still here the problem is the
      // network or the server, so keep the person signed in on what we last knew.
      setUser(tokens.get() ? cached() : null);
    }
  }, []);

  useEffect(() => {
    setAuthLostHandler(() => { dropCache(); setUser(null); inform(lang === "en" ? "Please sign in again" : "Ingia tena", lang === "en" ? "Your session ended. Sign in to continue." : "Muda wako wa kuingia umeisha. Ingia ili uendelee."); });
    if (tokens.get()) refreshUser().finally(() => setLoading(false));
  }, [refreshUser]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (user) localStorage.setItem(CACHE, JSON.stringify(user));
    setCacheOwner(user?.id ?? null);
  }, [user]);

  useEffect(() => {
    if (user?.language === "sw" || user?.language === "en") setLang(user.language);
  }, [user?.language, setLang]);

  const acceptAuth = useCallback(
    (payload: AuthPayload) => {
      tokens.set({ access: payload.access, refresh: payload.refresh });
      queryClient.clear();
      setUser(payload.user);
      return payload.user;
    },
    [queryClient],
  );

  const value = useMemo(
    () => ({ user, loading, acceptAuth, setUser, logout, refreshUser }),
    [user, loading, acceptAuth, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
