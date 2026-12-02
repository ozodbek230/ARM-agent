import { useCallback, useEffect, useRef, useState } from "react";

import { api, xatoMatni } from "@/lib/api";

interface UseApiDataNatija<T> {
  data: T | null;
  yuklanmoqda: boolean;
  xato: string | null;
  qaytaYuklash: () => void;
  ozgartirish: (qiymat: T) => void;
}

/**
 * Bitta GET so'rovini boshqaruvchi kichik hook.
 * Komponent o'chirilganda so'rov bekor qilinadi, qayta yuklash mumkin.
 */
export function useApiData<T>(
  path: string | null,
  params?: Record<string, string | number | undefined>,
): UseApiDataNatija<T> {
  const [data, setData] = useState<T | null>(null);
  const [yuklanmoqda, setYuklanmoqda] = useState(Boolean(path));
  const [xato, setXato] = useState<string | null>(null);
  const [takror, setTakror] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const paramsKaliti = params ? JSON.stringify(params) : "";

  const qaytaYuklash = useCallback(() => setTakror((value) => value + 1), []);
  const ozgartirish = useCallback((qiymat: T) => setData(qiymat), []);

  useEffect(() => {
    if (!path) {
      setData(null);
      setYuklanmoqda(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setYuklanmoqda(true);
    setXato(null);

    api
      .get<T>(path, {
        params: paramsKaliti ? (JSON.parse(paramsKaliti) as Record<string, string | number>) : undefined,
        signal: controller.signal,
      })
      .then((javob) => {
        if (!controller.signal.aborted) setData(javob);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setXato(xatoMatni(error));
        setData(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setYuklanmoqda(false);
      });

    return () => controller.abort();
  }, [path, paramsKaliti, takror]);

  return { data, yuklanmoqda, xato, qaytaYuklash, ozgartirish };
}
