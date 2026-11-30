import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * History API asosidagi yengil router.
 * Tashqi kutubxonasiz — faqat pathname/searchni kuzatadi va `navigate` beradi.
 */

interface LocationState {
  path: string;
  search: string;
}

type Listener = () => void;

const listeners = new Set<Listener>();

function currentLocation(): LocationState {
  return {
    path: window.location.pathname || "/",
    search: window.location.search,
  };
}

function notify(): void {
  for (const listener of listeners) listener();
}

export function navigate(to: string, options?: { replace?: boolean }): void {
  if (typeof window === "undefined") return;
  const target = to.startsWith("/") ? to : `/${to}`;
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
