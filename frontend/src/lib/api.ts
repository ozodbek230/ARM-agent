import { tokenStore } from "./tokenStore";
import type { TokenJavobi } from "@/types/auth";

/**
 * API bazasi:
 * - `vite dev` da `/api` so'rovlari backendga proksi qilinadi.
 * - Production build `/web/` dan berilganda backend bilan bir origin bo'ladi,
 *   shuning uchun to'g'ridan-to'g'ri `/api/v1` ishlaydi.
 * - `VITE_API_BASE_URL` berilsa, u ustuvor (masalan alohida frontend domeni uchun).
 */
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") || "/api/v1";

let on401Handler: (() => void) | null = null;

/** 401 (sessiya tugashi) bo'lganda chaqiriladigan handler. */
export function on401(cb: () => void): void {
  on401Handler = cb;
}

export class ApiClientError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status = 0, detail?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.detail = detail;
  }
}

function statusFallbackMessage(status: number): string {
  const xabarlar: Record<number, string> = {
    401: "Sessiya tugagan. Qaytadan kiring.",
    403: "Bu amalga ruxsatingiz yo'q",
    404: "Ma'lumot topilmadi",
    422: "Ma'lumotlar noto'g'ri kiritilgan",
    429: "Juda ko'p urinish. Bir oz kuting.",
  };
  if (xabarlar[status]) return xabarlar[status];
  return status >= 500 ? "Server xatosi. Qaytadan urinib ko'ring." : "So'rovda xatolik yuz berdi";
}

/** FastAPI `detail` (string | validation errors) ni o'qiladigan xabarga aylantiradi. */
function detailToMessage(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => (typeof item?.msg === "string" ? item.msg : ""))
      .filter(Boolean)
      .join("; ");
  }
  if (detail && typeof detail === "object" && "msg" in detail && typeof detail.msg === "string") {
    return detail.msg;
  }
  return "";
}

export interface RequestOptions {
  params?: Record<string, string | number | undefined>;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  skipAuth?: boolean;
}

function buildUrl(path: string, params?: Record<string, string | number | undefined>): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const base = `${API_BASE}${cleanPath}`;
  if (!params) return base;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `${base}?${qs}` : base;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const errObj = payload as { detail?: unknown } | null;
    const message = detailToMessage(errObj?.detail) || statusFallbackMessage(response.status);
    throw new ApiClientError(message, response.status, errObj?.detail);
  }
  return payload as T;
}

/** Bir vaqtda kelgan bir nechta 401 uchun faqat bitta refresh so'rovi yuboriladi. */
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = tokenStore.getRefresh();
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(buildUrl("/auth/refresh"), {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!response.ok) return null;
        const data = (await response.json()) as TokenJavobi;
        if (!data?.access_token || !data?.refresh_token) return null;
        tokenStore.setTokens(data.access_token, data.refresh_token);
        return data.access_token;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function send(
  method: string,
  url: string,
  body: unknown,
  options: RequestOptions,
  token: string | null,
): Promise<Response> {
  const headers = new Headers({ Accept: "application/json", ...options.headers });
  if (body !== undefined) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  try {
    return await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    // Bekor qilingan so'rov (AbortController) — bu xato emas, chaqiruvchi o'zi hal qiladi.
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiClientError(
      "Serverga ulanib bo'lmadi. Tarmoq ulanishini yoki server holatini tekshiring.",
      0,
    );
  }
}

export const api = {
  async get<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", path, undefined, options);
  },
  async post<T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", path, body, options);
  },
  async put<T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("PUT", path, body, options);
  },
  async patch<T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("PATCH", path, body, options);
  },
  async del<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("DELETE", path, undefined, options);
  },

  async request<T>(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<T> {
    const url = buildUrl(path, options.params);
    const useAuth = !options.skipAuth;

    let response = await send(method, url, body, options, useAuth ? tokenStore.get() : null);

    // 401 — access token muddati tugagan bo'lishi mumkin: refresh token bilan
    // yangilab, so'rovni bir marta qayta yuboramiz. Refresh ham ishlamasa,
    // sessiyani tozalab login sahifasiga qaytaramiz.
    if (response.status === 401 && useAuth) {
      const newToken = await refreshAccessToken();
      if (newToken) {
        response = await send(method, url, body, options, newToken);
      }
      if (response.status === 401) {
        tokenStore.clear();
        on401Handler?.();
      }
    }

    return parseResponse<T>(response);
  },
};

export function xatoMatni(error: unknown): string {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error) return error.message;
  return "Noma'lum xato yuz berdi";
}
