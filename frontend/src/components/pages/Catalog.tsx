import { m } from "framer-motion";
import { ChevronLeft, ChevronRight, RefreshCw, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorState, LoadingGrid, PageHeader } from "@/components/ui/PageStates";
import { Toast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { sanaVaqt } from "@/lib/format";
import { api, xatoMatni } from "@/lib/api";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Kitob, KitobQidiruvNatijasi } from "@/types/book";
import type { BronHolati, IjaraRoyxati, BronRoyxati } from "@/types/arm";
import { bronFaolmi } from "@/types/arm";

type Harakat = "ijara" | "bron";

const SAHIFA_HAJMI = 24;

/** Katalog: qidiruv, janr/holat filtrlari, sahifalash va ijara/bron amallari. */
export function Catalog() {
  const { user } = useAuth();
  const [soz, setSoz] = useState("");
  const [janr, setJanr] = useState<string | null>(null);
  const [holat, setHolat] = useState<string | null>(null);
  const [skip, setSkip] = useState(0);
  const [kitoblar, setKitoblar] = useState<Kitob[]>([]);
  const [total, setTotal] = useState(0);
  const [janrlar, setJanrlar] = useState<string[]>([]);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [xato, setXato] = useState<string | null>(null);
  const [harakatHolat, setHarakatHolat] = useState<{ id: number; tur: Harakat } | null>(null);
  const { xabar: bildirishnoma, korsatish: xabar } = useToast();
  const [tanlangan, setTanlangan] = useState<Kitob | null>(null);
  const [faolIjaralar, setFaolIjaralar] = useState<Set<number>>(new Set());
  // Kitob ID -> bron holati. "notified" bo'lsa foydalanuvchi kitobni olib ketishi mumkin.
  const [bronlar, setBronlar] = useState<Map<number, BronHolati>>(new Map());
  const [malumotVersiyasi, setMalumotVersiyasi] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const yuklash = useCallback(async () => {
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
          status: holat || undefined,
          skip,
          limit: SAHIFA_HAJMI,
          sort_by: "title",
          order: "asc",
        },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setKitoblar(javob.items);
      setTotal(javob.total);
    } catch (error: unknown) {
      if (controller.signal.aborted) return;
      setXato(xatoMatni(error));
      setKitoblar([]);
      setTotal(0);
    } finally {
      if (!controller.signal.aborted) setYuklanmoqda(false);
    }
  }, [soz, janr, holat, skip]);

  // Qidiruv/filtr o'zgarganda sahifa boshiga qaytamiz, so'ng 220ms debounce bilan yuklaymiz.
  useEffect(() => {
    setSkip(0);
  }, [soz, janr, holat]);

  useEffect(() => {
    const timer = window.setTimeout(() => void yuklash(), 220);
    return () => window.clearTimeout(timer);
  }, [yuklash]);

  useEffect(() => {
    api
      .get<string[]>("/books/genres")
      .then(setJanrlar)
      .catch(() => setJanrlar([]));
    return () => abortRef.current?.abort();
  }, []);

  // Foydalanuvchining faol ijara va bronlarini yuklab, tugmalarni mos holatga keltirish.
  useEffect(() => {
    if (!user) return;
    let faol = true;
    Promise.all([
      api.get<IjaraRoyxati>("/borrows/my"),
      api.get<BronRoyxati>("/borrows/reservations/my"),
    ])
      .then(([ijaralar, bronlarJavobi]) => {
        if (!faol) return;
        setFaolIjaralar(
          new Set(
            ijaralar.items.filter((item) => item.status !== "returned").map((item) => item.book_id),
          ),
        );
        setBronlar(
          new Map(
            bronlarJavobi.items
              .filter((item) => bronFaolmi(item.status))
              .map((item) => [item.book_id, item.status] as const),
          ),
        );
      })
      .catch(() => {});
    return () => {
      faol = false;
    };
  }, [user, malumotVersiyasi]);

  const amal = useCallback(
    async (kitob: Kitob, tur: Harakat) => {
      setHarakatHolat({ id: kitob.id, tur });
      try {
        if (tur === "ijara") {
          await api.post("/borrows", { book_id: kitob.id, days: 14 });
          setFaolIjaralar((oldingi) => new Set(oldingi).add(kitob.id));
          // Navbatdagi bron ijara bilan yakunlanadi.
          setBronlar((oldingi) => {
            const keyingi = new Map(oldingi);
            keyingi.delete(kitob.id);
            return keyingi;
          });
          xabar(`«${kitob.title}» ijaraga olindi. Muddat: 14 kun.`);
        } else {
          await api.post("/borrows/reservations", { book_id: kitob.id });
          setBronlar((oldingi) => new Map(oldingi).set(kitob.id, "waiting"));
          xabar(`«${kitob.title}» uchun navbatga yozildingiz.`);
        }
        setTanlangan(null);
        setMalumotVersiyasi((v) => v + 1);
        void yuklash();
      } catch (error: unknown) {
        xabar(xatoMatni(error));
      } finally {
        setHarakatHolat(null);
      }
    },
    [xabar, yuklash],
  );

  /** Tugma holati: kitobni olish mumkinmi yoki navbatga yozilish kerakmi. */
  const tugmaHolati = (kitob: Kitob) => {
    const bronHolati = bronlar.get(kitob.id);
    // Navbat keldi (notified) — kitob shu foydalanuvchi uchun saqlanmoqda, olish mumkin.
    if (bronHolati === "notified") return "olish" as const;
    if (kitob.status === "available") return "olish" as const;
    if (bronHolati) return "bronlangan" as const;
    return "navbat" as const;
  };

  const sahifalar = Math.max(1, Math.ceil(total / SAHIFA_HAJMI));
  const joriySahifa = Math.floor(skip / SAHIFA_HAJMI) + 1;

  return (
    <div>
      <PageHeader
        title="Kitob katalogi"
        description="Kutubxonadagi kitoblarni qidiring, mavjudligini tekshiring va javon manzilini toping."
        action={
          <Button variant="outline" onClick={() => void yuklash()} disabled={yuklanmoqda}>
            <RefreshCw className={cn("h-4 w-4", yuklanmoqda && "animate-spin")} />
            Yangilash
          </Button>
        }
      />

      {/* Qidiruv va filtrlar */}
      <div className="glass mb-6 rounded-2xl p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={soz}
            onChange={(event) => setSoz(event.target.value)}
            placeholder="Kitob nomi, muallif yoki janr bo'yicha qidiring…"
            className="h-11 w-full rounded-xl border border-slate-200/80 bg-white/70 pl-10 pr-10 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
          />
          {soz ? (
            <button
              type="button"
              onClick={() => setSoz("")}
              aria-label="Qidiruvni tozalash"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
          <FilterChip active={janr === null} onClick={() => setJanr(null)}>
            Barcha janrlar
          </FilterChip>
          {janrlar.map((nom) => (
            <FilterChip key={nom} active={janr === nom} onClick={() => setJanr(nom)}>
              {nom}
            </FilterChip>
          ))}
        </div>

        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          <FilterChip active={holat === null} onClick={() => setHolat(null)}>
            Barcha holatlar
          </FilterChip>
          {["available", "borrowed", "reserved"].map((qiymat) => (
            <FilterChip key={qiymat} active={holat === qiymat} onClick={() => setHolat(qiymat)}>
              {qiymat === "available" ? "Mavjud" : qiymat === "borrowed" ? "Ijarada" : "Bron"}
            </FilterChip>
          ))}
        </div>

        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          {yuklanmoqda ? "Qidirilmoqda…" : `${total} ta kitob topildi`}
        </p>
      </div>

      {xato ? (
        <ErrorState xato={xato} onRetry={() => void yuklash()} />
      ) : yuklanmoqda && kitoblar.length === 0 ? (
        <LoadingGrid />
      ) : kitoblar.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="Hech narsa topilmadi"
          description="Boshqa so'z yoki filtr bilan qidirib ko'ring."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSoz("");
                setJanr(null);
                setHolat(null);
              }}
            >
              Filtrlarni tozalash
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kitoblar.map((kitob, index) => {
            const holatTuri = tugmaHolati(kitob);
            const band = harakatHolat?.id === kitob.id;
            return (
              <m.div
                key={kitob.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={safeTransition({ duration: 0.25, delay: Math.min(index * 0.025, 0.3) })}
                className="glass flex flex-col rounded-2xl p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="line-clamp-2 font-semibold leading-snug text-slate-900 dark:text-white">
                      {kitob.title}
                    </h3>
                    <p className="mt-1 truncate text-sm text-slate-500 dark:text-slate-400">
                      {kitob.author}
                    </p>
                  </div>
                  <StatusBadge holat={kitob.status} />
                </div>

                <dl className="mt-4 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex justify-between gap-3">
                    <dt>Janr</dt>
                    <dd className="truncate font-medium text-slate-700 dark:text-slate-200">
                      {kitob.genre}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>Yil</dt>
                    <dd className="font-medium text-slate-700 dark:text-slate-200">{kitob.year}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>Javon</dt>
                    <dd className="truncate font-medium text-slate-700 dark:text-slate-200">
                      {kitob.shelf_location}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex gap-2 border-t border-slate-900/[0.06] pt-4 dark:border-white/[0.08]">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => setTanlangan(kitob)}
                  >
                    Batafsil
                  </Button>
                  {user ? (
                    holatTuri === "bronlangan" ? (
                      <Button variant="outline" size="sm" className="flex-1" disabled>
                        Bron qilingan
                      </Button>
                    ) : holatTuri === "olish" ? (
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={band || faolIjaralar.has(kitob.id)}
                        onClick={() => void amal(kitob, "ijara")}
                      >
                        {faolIjaralar.has(kitob.id) ? "Ijarada" : "Ijaraga olish"}
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        disabled={band}
                        onClick={() => void amal(kitob, "bron")}
                      >
                        Navbatga yozilish
                      </Button>
                    )
                  ) : null}
                </div>
              </m.div>
            );
          })}
        </div>
      )}

      {/* Sahifalash */}
      {!xato && total > SAHIFA_HAJMI ? (
        <div className="mt-6 flex items-center justify-between text-sm">
          <span className="text-slate-500 dark:text-slate-400">
            {skip + 1}–{Math.min(skip + SAHIFA_HAJMI, total)} / {total}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={joriySahifa === 1 || yuklanmoqda}
              onClick={() => setSkip((qiymat) => Math.max(0, qiymat - SAHIFA_HAJMI))}
            >
              <ChevronLeft className="h-4 w-4" />
              Oldingi
            </Button>
            <span className="px-1 text-xs text-slate-500 dark:text-slate-400">
              {joriySahifa} / {sahifalar}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={joriySahifa >= sahifalar || yuklanmoqda}
              onClick={() => setSkip((qiymat) => qiymat + SAHIFA_HAJMI)}
            >
              Keyingi
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* Kitob tafsiloti */}
      {tanlangan ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-sm sm:items-center sm:p-6">
          <div
            role="presentation"
            className="absolute inset-0"
            onClick={() => setTanlangan(null)}
          />
          <m.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={safeTransition({ duration: 0.24 })}
            className="glass relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-6 sm:rounded-3xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <StatusBadge holat={tanlangan.status} />
                <h3 className="mt-3 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {tanlangan.title}
                </h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {tanlangan.author} · {tanlangan.year}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTanlangan(null)}
                aria-label="Yopish"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <InfoCard label="Janr" value={tanlangan.genre} />
              <InfoCard label="Nashr yili" value={String(tanlangan.year)} />
              <InfoCard label="Javon manzili" value={tanlangan.shelf_location} />
              <InfoCard label="Qo'shilgan" value={sanaVaqt(tanlangan.created_at)} />
            </div>

            <p className="mt-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {tanlangan.description || "Bu kitob haqida qo'shimcha tavsif mavjud emas."}
            </p>

            {user ? (
              <div className="mt-6 flex gap-2">
                {tugmaHolati(tanlangan) === "bronlangan" ? (
                  <Button variant="outline" className="flex-1" disabled>
                    Bron qilingan
                  </Button>
                ) : tugmaHolati(tanlangan) === "olish" ? (
                  <Button
                    className="flex-1"
                    disabled={
                      harakatHolat?.id === tanlangan.id || faolIjaralar.has(tanlangan.id)
                    }
                    onClick={() => void amal(tanlangan, "ijara")}
                  >
                    {faolIjaralar.has(tanlangan.id) ? "Sizda bu kitob bor" : "Ijaraga olish"}
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    className="flex-1"
                    disabled={harakatHolat?.id === tanlangan.id}
                    onClick={() => void amal(tanlangan, "bron")}
                  >
                    Navbatga yozilish
                  </Button>
                )}
              </div>
            ) : null}
          </m.div>
        </div>
      ) : null}

      <Toast xabar={bildirishnoma} />
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-9 shrink-0 rounded-full px-4 text-xs font-medium transition-colors",
        active
          ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
          : "bg-slate-900/[0.05] text-slate-600 hover:bg-slate-900/10 dark:bg-white/[0.07] dark:text-slate-300 dark:hover:bg-white/[0.12]",
      )}
    >
      {children}
    </button>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-900/[0.035] p-3 dark:bg-white/[0.05]">
      <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="mt-1 truncate font-medium text-slate-800 dark:text-slate-100">{value}</dd>
    </div>
  );
}
