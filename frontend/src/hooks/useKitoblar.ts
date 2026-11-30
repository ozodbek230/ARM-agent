import { useCallback, useEffect, useRef, useState } from "react";

import { api, xatoMatni } from "@/lib/api";
import type { Kitob, KitobQidiruvNatijasi } from "@/types/book";

interface UseKitoblarOptions {
  limit?: number;
}

interface UseKitoblarNatijasi {
  kitoblar: Kitob[];
  total: number;
  yuklanmoqda: boolean;
  xato: string | null;
  janrlar: string[];
  qidiruv: (soz: string, janr?: string | null) => void;
  qaytaYuklash: () => void;
}

/**
 * Kiosk uchun kitoblar ro'yxati va qidiruvini boshqaruvchi hook.
 * Qidiruv so'rovi kechiktiriladi (debounce) va eski javoblar bekor qilinadi.
 */
export function useKitoblar({ limit = 24 }: UseKitoblarOptions = {}): UseKitoblarNatijasi {
  const [kitoblar, setKitoblar] = useState<Kitob[]>([]);
  const [total, setTotal] = useState(0);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [xato, setXato] = useState<string | null>(null);
  const [janrlar, setJanrlar] = useState<string[]>([]);

  const sozRef = useRef("");
  const janrRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);

  const yuklash = useCallback(
    async (soz: string, janr: string | null) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setYuklanmoqda(true);
      setXato(null);

      try {
        const javob = await api.get<KitobQidiruvNatijasi>("/books/search", {
          params: {
            query: soz.trim() || undefined,
            genre: janr || undefined,
            limit,
            sort_by: "title",
            order: "asc",
          },
          signal: controller.signal,
          skipAuth: true,
        });
        if (controller.signal.aborted) return;
        setKitoblar(javob.items);
        setTotal(javob.total);
      } catch (error) {
        if (controller.signal.aborted) return;
        setXato(xatoMatni(error));
        setKitoblar([]);
        setTotal(0);
      } finally {
        if (!controller.signal.aborted) setYuklanmoqda(false);
      }
    },
    [limit],
  );

  const qidiruv = useCallback(
    (soz: string, janr: string | null = janrRef.current) => {
      sozRef.current = soz;
      janrRef.current = janr;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        void yuklash(sozRef.current, janrRef.current);
      }, 260);
    },
    [yuklash],
  );

  const qaytaYuklash = useCallback(() => {
    void yuklash(sozRef.current, janrRef.current);
  }, [yuklash]);

  // Birinchi yuklash + janrlar ro'yxati.
  useEffect(() => {
    void yuklash("", null);
    api
      .get<string[]>("/books/genres", { skipAuth: true })
      .then(setJanrlar)
      .catch(() => setJanrlar([]));

    return () => {
      abortRef.current?.abort();
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [yuklash]);

  return { kitoblar, total, yuklanmoqda, xato, janrlar, qidiruv, qaytaYuklash };
}
