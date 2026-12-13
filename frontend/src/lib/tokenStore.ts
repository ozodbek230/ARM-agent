const TOKEN_KEY = "arm_access_token";
const REFRESH_KEY = "arm_refresh_token";

export const tokenStore = {
  get(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(TOKEN_KEY);
  },
  /** Saqlangan refresh tokenni o'qish (401 bo'lganda tokenni yangilash uchun). */
  getRefresh(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(REFRESH_KEY);
  },
  hasSession(): boolean {
    return Boolean(this.get() || this.getRefresh());
  },
  setTokens(access: string, refresh: string): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(TOKEN_KEY, access);
    window.localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear(): void {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
  },
};
