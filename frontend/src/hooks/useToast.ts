import { useCallback, useEffect, useRef, useState } from "react";

interface UseToastNatija {
  xabar: string | null;
  korsatish: (matn: string) => void;
  yopish: () => void;
}

/**
 * Qisqa muddatli bildirishnoma (toast) holati.
 *
 * Komponent o'chirilganda timer tozalanadi — aks holda React "state update on
 * unmounted component" ogohlantirishini beradi va eski xabar yangisini erta yopadi.
 */
export function useToast(muddatMs = 4_000): UseToastNatija {
  const [xabar, setXabar] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const tozalash = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const yopish = useCallback(() => {
    tozalash();
    setXabar(null);
  }, [tozalash]);

  const korsatish = useCallback(
    (matn: string) => {
      tozalash();
      setXabar(matn);
      timerRef.current = window.setTimeout(() => setXabar(null), muddatMs);
    },
    [muddatMs, tozalash],
  );

  useEffect(() => tozalash, [tozalash]);

  return { xabar, korsatish, yopish };
}
