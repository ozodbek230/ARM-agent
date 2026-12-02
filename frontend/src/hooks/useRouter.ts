import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * History API asosidagi yengil router.
 * Tashqi kutubxonasiz — faqat pathname/searchni kuzatadi va `navigate` beradi.
 *
 * Production build backend tomonidan `/web/` ostida beriladi (`vite base: "/web/"`).
 * Shu sababli URL prefiksi (`import.meta.env.BASE_URL`) hisobga olinadi:
 * brauzer yo'li `/web/kiosk` bo'lsa, router uchun path `/kiosk` bo'ladi.
 */

interface LocationState {
  path: string;
  search: string;
}

type Listener = () => void;

const listeners = new Set<Listener>();

/** Vite `base` qiymati (masalan `/web/`) — oxiridagi slash olib tashlanadi. */
export const BASE_PATH = (() => {
  const raw = (import.meta.env.BASE_URL as string | undefined) ?? "/";
  const trimmed = raw.replace(/\/+$/, "");
  return trimmed === "" ? "" : trimmed;
})();

/** Prefikssiz, router uchun kanonik yo'l. */
export function stripBase(pathname: string): string {
  let path = pathname || "/";
  if (BASE_PATH && (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`))) {
    path = path.slice(BASE_PATH.length) || "/";
  }
  if (!path.startsWith("/")) path = `/${path}`;
  return path;
}

/** Router yo'lini brauzer uchun to'liq URL ga aylantirish. */
export function withBase(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return BASE_PATH ? `${BASE_PATH}${clean === "/" ? "/" : clean}` : clean;
}

function currentLocation(): LocationState {
  return {
    path: stripBase(window.location.pathname),
    search: window.location.search,
  };
}

function notify(): void {
  for (const listener of listeners) listener();
}

export function navigate(to: string, options?: { replace?: boolean }): void {
  if (typeof window === "undefined") return;
  // Tashqi havola (http://...) yoki allaqachon prefiksli yo'l bo'lsa, qayta qo'shmaymiz.
  if (/^[a-z]+:\/\//i.test(to)) {
    window.location.href = to;
    return;
  }
  const routerPath = to.startsWith("/") ? to : `/${to}`;
  const target = routerPath.startsWith(`${BASE_PATH}/`) || routerPath === BASE_PATH
    ? routerPath
    : withBase(routerPath);

  const same = `${window.location.pathname}${window.location.search}` === target;
  if (!same) {
    if (options?.replace) {
      window.history.replaceState(null, "", target);
    } else {
      window.history.pushState(null, "", target);
    }
  }
  notify();
  window.scrollTo({ top: 0, behavior: "auto" });
}

export function useRouter() {
  const [location, setLocation] = useState<LocationState>(currentLocation);

  useEffect(() => {
    const onChange = () => setLocation(currentLocation());
    window.addEventListener("popstate", onChange);
    listeners.add(onChange);
    return () => {
      window.removeEventListener("popstate", onChange);
      listeners.delete(onChange);
    };
  }, []);

  const query = useMemo(() => new URLSearchParams(location.search), [location.search]);

  const go = useCallback((to: string, options?: { replace?: boolean }) => {
    navigate(to, options);
  }, []);

  return { path: location.path, search: location.search, query, navigate: go };
}
