import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { api, on401 } from "@/lib/api";
import { tokenStore } from "@/lib/tokenStore";
import { navigate } from "@/hooks/useRouter";
import type { Foydalanuvchi, HemisLoginPayload, LoginPayload, RegisterPayload, TokenJavobi } from "@/types/auth";

interface AuthContextValue {
  user: Foydalanuvchi | null;
  isReady: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  hemisLogin: (payload: HemisLoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Foydalanuvchi | null>(null);
  const [isReady, setIsReady] = useState(false);

  const tozalash = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  // 401 — sessiya tugaganda holatni tozalab login sahifasiga yuborish
  useEffect(() => {
    on401(() => {
      tozalash();
      navigate("/login", { replace: true });
    });
  }, [tozalash]);

  // Saqlangan token bilan joriy foydalanuvchini tiklash
  useEffect(() => {
    let faol = true;
    // Access token muddati tugagan bo'lsa ham refresh token bilan tiklash mumkin.
    if (!tokenStore.hasSession()) {
      setIsReady(true);
      return;
    }

    api
      .get<Foydalanuvchi>("/auth/me")
      .then((javob) => {
        if (faol) setUser(javob);
      })
      .catch(() => {
        if (faol) tozalash();
      })
      .finally(() => {
        if (faol) setIsReady(true);
      });

    return () => {
      faol = false;
    };
  }, [tozalash]);

  const login = useCallback(async (payload: LoginPayload) => {
    const javob = await api.post<TokenJavobi>("/auth/login", payload, { skipAuth: true });
    tokenStore.setTokens(javob.access_token, javob.refresh_token);
    setUser(await api.get<Foydalanuvchi>("/auth/me"));
  }, []);

  const hemisLogin = useCallback(async (payload: HemisLoginPayload) => {
    const javob = await api.post<TokenJavobi>("/auth/hemis-login", payload, { skipAuth: true });
    tokenStore.setTokens(javob.access_token, javob.refresh_token);
    setUser(await api.get<Foydalanuvchi>("/auth/me"));
  }, []);

  // Ro'yxatdan o'tish endpointi token qaytarmaydi — muvaffaqiyatdan keyin avtomatik kiramiz.
  const register = useCallback(
    async (payload: RegisterPayload) => {
      await api.post<Foydalanuvchi>("/auth/register", payload, { skipAuth: true });
      const javob = await api.post<TokenJavobi>(
        "/auth/login",
        { username: payload.username, password: payload.password },
        { skipAuth: true },
      );
      tokenStore.setTokens(javob.access_token, javob.refresh_token);
      setUser(await api.get<Foydalanuvchi>("/auth/me"));
    },
    [],
  );

  const logout = useCallback(() => {
    tozalash();
    navigate("/login", { replace: true });
  }, [tozalash]);

  const value = useMemo(
    () => ({ user, isReady, login, hemisLogin, register, logout }),
    [user, isReady, login, hemisLogin, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth faqat AuthProvider ichida ishlatiladi");
  return context;
}
