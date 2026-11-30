import { AnimatePresence, m } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  LibraryBig,
  Maximize,
  Minimize,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { KioskBookCard } from "@/components/kiosk/KioskBookCard";
import { KioskBookDetail } from "@/components/kiosk/KioskBookDetail";
import { KioskKeyboard } from "@/components/kiosk/KioskKeyboard";
import { KioskSearchBar } from "@/components/kiosk/KioskSearchBar";
import { vaqtSana } from "@/components/kiosk/kioskUtils";
import { useKitoblar } from "@/hooks/useKitoblar";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Kitob } from "@/types/book";

type Bosqich = "xushkelibsiz" | "katalog";

/** Harakatsizlikdan keyin kiosk xush kelibsiz ekraniga qaytadi (ms). */
const BOSH_HOLAT_MS = 75_000;

/**
 * Kiosk ekrani — Apple minimalizm uslubida.
 * To'liq ekranli, sensorli, mustaqil (auth talab qilmaydi) interfeys:
 * xush kelibsiz ekrani → katalog → qidiruv/klaviatura → kitob tafsiloti.
 */
export function KioskPage() {
  const [bosqich, setBosqich] = useState<Bosqich>("xushkelibsiz");
  const [soz, setSoz] = useState("");
  const [janr, setJanr] = useState<string | null>(null);
  const [klaviatura, setKlaviatura] = useState(false);
  const [tanlangan, setTanlangan] = useState<Kitob | null>(null);
  const [bildirishnoma, setBildirishnoma] = useState<string | null>(null);
  const [hozir, setHozir] = useState(() => new Date());
  const [tolikEkran, setTolikEkran] = useState(false);


  const { kitoblar, total, yuklanmoqda, xato, janrlar, qidiruv, qaytaYuklash } =
    useKitoblar({ limit: 36 });

  const oxirgiHarakat = useRef(Date.now());
  const bildirishnomaTimer = useRef<number | null>(null);

  // Soat — har daqiqada yangilanadi.
  useEffect(() => {
    const timer = window.setInterval(() => setHozir(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Harakatsizlikda xush kelibsiz ekraniga qaytish.
  useEffect(() => {
    if (bosqich !== "katalog") return;
    const timer = window.setInterval(() => {
      if (Date.now() - oxirgiHarakat.current > BOSH_HOLAT_MS) {
        setBosqich("xushkelibsiz");
        setKlaviatura(false);
        setTanlangan(null);
        setSoz("");
        setJanr(null);
        qidiruv("", null);
      }
    }, 2_000);
    return () => window.clearInterval(timer);
  }, [bosqich, qidiruv]);

  const harakat = useCallback(() => {
    oxirgiHarakat.current = Date.now();
  }, []);

  useEffect(() => {
    const onInteract = () => harakat();
    window.addEventListener("pointerdown", onInteract);
    window.addEventListener("keydown", onInteract);
    return () => {
      window.removeEventListener("pointerdown", onInteract);
      window.removeEventListener("keydown", onInteract);
    };
  }, [harakat]);

  useEffect(
    () => () => {
      if (bildirishnomaTimer.current) window.clearTimeout(bildirishnomaTimer.current);
    },
    [],
  );

  const vaqt = useMemo(() => vaqtSana(hozir), [hozir]);

  const xabar = useCallback((matn: string) => {
    setBildirishnoma(matn);
    if (bildirishnomaTimer.current) window.clearTimeout(bildirishnomaTimer.current);
    bildirishnomaTimer.current = window.setTimeout(() => setBildirishnoma(null), 3_600);
  }, []);

  const boshlash = () => {
    harakat();
    setBosqich("katalog");
  };

  const janrTanlash = (qiymat: string | null) => {
    harakat();
    setJanr(qiymat);
    qidiruv(soz, qiymat);
  };

  const qidirish = () => {
    harakat();
    setKlaviatura(false);
    qidiruv(soz, janr);
  };

  const klaviaturaTugma = (belgi: string) => {
    harakat();
    setSoz((oldingi) => (oldingi + belgi).slice(0, 60));
  };

  const ochirish = () => {
    harakat();
    setSoz((oldingi) => oldingi.slice(0, -1));
  };

  const tozalash = () => {
    harakat();
    setSoz("");
  };

  const tolikEkranAlmashtir = useCallback(() => {
    if (typeof document === "undefined") return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onChange = () => setTolikEkran(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  return (
    <div className="kiosk-root kiosk-bg relative min-h-screen overflow-hidden">
      {/* Yuqori panel */}
      <header className="relative z-20">
        <div className="kiosk-container flex items-center justify-between px-6 py-5 sm:px-10 sm:py-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1d1d1f] text-white shadow-sm">
              <LibraryBig className="h-5 w-5" strokeWidth={1.8} />
            </span>
            <div className="leading-tight">
              <p className="text-[15px] font-semibold tracking-tight text-[#1d1d1f]">
                Axborot Resurs Markazi
              </p>
              <p className="text-xs text-slate-500">Kiosk · Katalog</p>
            </div>
          </div>

          <div className="flex items-center gap-4 sm:gap-6">
            <button
              type="button"
              onClick={tolikEkranAlmashtir}
              aria-label={tolikEkran ? "To'liq ekrandan chiqish" : "To'liq ekran"}
              title={tolikEkran ? "To'liq ekrandan chiqish" : "To'liq ekran"}
              className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-900/[0.05] hover:text-slate-700"
            >
              {tolikEkran ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>

            <div className="text-right leading-tight">
              <p className="text-[17px] font-semibold tabular-nums tracking-tight text-[#1d1d1f]">
                {vaqt.vaqt}
              </p>
              <p className="text-xs text-slate-500">
                {vaqt.kun}, {vaqt.sana}
              </p>
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence mode="wait">
        {bosqich === "xushkelibsiz" ? (
          <m.main
            key="xushkelibsiz"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={safeTransition({ duration: 0.45, ease: [0.22, 1, 0.36, 1] })}
            className="relative z-10 flex min-h-[calc(100vh-92px)] flex-col items-center justify-center px-6 pb-16 text-center"
          >
            <m.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={safeTransition({ duration: 0.7, ease: [0.22, 1, 0.36, 1] })}
              className="kiosk-container flex flex-col items-center"
            >
              <span className="kiosk-card mb-8 flex h-20 w-20 items-center justify-center rounded-[26px]">
                <BookOpen className="h-9 w-9 text-[#0071e3]" strokeWidth={1.6} />
              </span>

              <p className="text-sm font-medium uppercase tracking-[0.18em] text-[#0071e3]">
                Kutubxona katalogi
              </p>
              <h1 className="kiosk-text-title mt-4 max-w-3xl text-[44px] text-[#1d1d1f] sm:text-6xl lg:text-7xl">
                Bilim olamiga
                <br />
                <span className="text-slate-400">xush kelibsiz.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-500 sm:text-xl">
                Kerakli kitobni toping, mavjudligini tekshiring va javon manzilini bilib oling.
              </p>

              <m.button
                type="button"
                onClick={boshlash}
                whileTap={{ scale: 0.97 }}
                className="kiosk-action mt-10 flex h-14 items-center gap-2 rounded-full px-9 text-lg font-semibold"
              >
                Katalogni ochish
                <ArrowRight className="h-5 w-5" />
              </m.button>

              <div className="mt-8 flex items-center gap-2 text-xs text-slate-400">
                <span className="kiosk-breath h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Boshlash uchun ekranga teging
              </div>
            </m.div>
          </m.main>
        ) : (
          <m.main
            key="katalog"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={safeTransition({ duration: 0.45, ease: [0.22, 1, 0.36, 1] })}
            className="relative z-10 pb-16"
          >
            <div className="kiosk-container px-6 sm:px-10">
              {/* Sarlavha */}
              <div className="mt-2 flex flex-wrap items-end justify-between gap-4 sm:mt-4">
                <div>
                  <h1 className="kiosk-text-large text-[30px] text-[#1d1d1f] sm:text-[40px]">
                    Katalog
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-500 sm:text-base">
                    {yuklanmoqda
                      ? "Kitoblar yuklanmoqda…"
                      : `${total} ta kitob topildi${janr ? ` · ${janr}` : ""}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    harakat();
                    qaytaYuklash();
                  }}
                  className="kiosk-card kiosk-card-interactive flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium text-slate-600"
                >
                  <RefreshCw
                    className={cn("h-3.5 w-3.5", yuklanmoqda && "animate-spin")}
                  />
                  Yangilash
                </button>
              </div>

              {/* Qidiruv */}
              <div className="mt-6">
                <KioskSearchBar
                  value={soz}
                  onChange={(qiymat) => {
                    harakat();
                    setSoz(qiymat);
                    qidiruv(qiymat, janr);
                  }}
                  onSubmit={qidirish}
                  onOpenKeyboard={() => {
                    harakat();
                    setKlaviatura(true);
                  }}
                />
              </div>

              {/* Janr filtrlari */}
              {janrlar.length > 0 ? (
                <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    data-active={janr === null}
                    onClick={() => janrTanlash(null)}
                    className="kiosk-chip h-10 shrink-0 rounded-full px-4 text-sm font-medium"
                  >
                    Barchasi
                  </button>
                  {janrlar.map((nom) => (
                    <button
                      key={nom}
                      type="button"
                      data-active={janr === nom}
                      onClick={() => janrTanlash(nom)}
                      className="kiosk-chip h-10 shrink-0 rounded-full px-4 text-sm font-medium"
                    >
                      {nom}
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Natijalar */}
              <div className="mt-7">
                {xato ? (
                  <XatoHolat xato={xato} onRetry={qaytaYuklash} />
                ) : yuklanmoqda && kitoblar.length === 0 ? (
                  <YuklanishSkeleti />
                ) : kitoblar.length === 0 ? (
                  <BoshHolat
                    soz={soz}
                    onClear={() => {
                      setSoz("");
                      qidiruv("", janr);
                    }}
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                    {kitoblar.map((kitob, index) => (
                      <KioskBookCard
                        key={kitob.id}
                        kitob={kitob}
                        index={index}
                        onOpen={(tanlov) => {
                          harakat();
                          setKlaviatura(false);
                          setTanlangan(tanlov);
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Pastki yo'naltiruvchi qator */}
              <div className="mt-10 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Sparkles className="h-3.5 w-3.5" />
                Kitobni tanlash uchun kartaga teging
                <ChevronRight className="h-3.5 w-3.5" />
              </div>
            </div>
          </m.main>
        )}
      </AnimatePresence>

      {/* Klaviatura paneli */}
      <AnimatePresence>
        {klaviatura ? (
          <m.div
            key="klaviatura"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={safeTransition({ type: "spring", stiffness: 320, damping: 34 })}
            className="fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.06] bg-[#f5f5f7]/95 px-4 py-4 backdrop-blur-xl sm:px-8"
          >
            <div className="kiosk-container">
              <div className="mb-3 flex items-center justify-between gap-4 px-1">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Search className="h-4 w-4 shrink-0 text-slate-400" />
                  <p className="truncate text-sm font-medium text-slate-700">
                    {soz || <span className="text-slate-400">Qidiruv matni…</span>}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">{soz.length}/60</span>
              </div>
              <KioskKeyboard
                onKey={klaviaturaTugma}
                onBackspace={ochirish}
                onClear={tozalash}
                onClose={() => setKlaviatura(false)}
                onEnter={qidirish}
              />
            </div>
          </m.div>
        ) : null}
      </AnimatePresence>

      {/* Kitob tafsiloti */}
      <AnimatePresence>
        {tanlangan ? (
          <KioskBookDetail
            key={tanlangan.id}
            kitob={tanlangan}
            onClose={() => setTanlangan(null)}
            onReserve={(kitob) => {
              setTanlangan(null);
              xabar(
                `«${kitob.title}» uchun ijaraga olish so'rovi yuborildi. Kutubxonachi yoniga murojaat qiling.`,
              );
            }}
          />
        ) : null}
      </AnimatePresence>

      {/* Bildirishnoma */}
      <AnimatePresence>
        {bildirishnoma ? (
          <m.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={safeTransition({ duration: 0.35, ease: [0.22, 1, 0.36, 1] })}
            className="fixed inset-x-4 bottom-6 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl bg-[#1d1d1f]/95 px-4 py-3.5 text-sm text-white shadow-xl backdrop-blur-xl sm:inset-x-auto sm:right-8"
          >
            <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#0a84ff]" />
            <span className="leading-snug">{bildirishnoma}</span>
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function YuklanishSkeleti() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: 10 }).map((_, index) => (
        <div key={index} className="kiosk-card animate-pulse rounded-2xl p-2.5">
          <div className="aspect-[3/4] w-full rounded-xl bg-slate-200/70" />
          <div className="mt-3 h-3.5 w-4/5 rounded bg-slate-200/70" />
          <div className="mt-2 h-3 w-3/5 rounded bg-slate-200/50" />
          <div className="mt-2.5 h-3 w-2/5 rounded bg-slate-200/40" />
        </div>
      ))}
    </div>
  );
}

function XatoHolat({ xato, onRetry }: { xato: string; onRetry: () => void }) {
  return (
    <div className="kiosk-card flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
      <p className="text-base font-semibold text-[#1d1d1f]">Ma'lumotlarni yuklab bo'lmadi</p>
      <p className="mt-1.5 max-w-sm text-sm text-slate-500">{xato}</p>
      <button
        type="button"
        onClick={onRetry}
        className="kiosk-action mt-6 flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold"
      >
        <RefreshCw className="h-4 w-4" />
        Qayta urinish
      </button>
    </div>
  );
}

function BoshHolat({ soz, onClear }: { soz: string; onClear: () => void }) {
  return (
    <div className="kiosk-card flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900/[0.04]">
        <Search className="h-6 w-6 text-slate-400" />
      </span>
      <p className="mt-5 text-base font-semibold text-[#1d1d1f]">Hech narsa topilmadi</p>
      <p className="mt-1.5 max-w-sm text-sm text-slate-500">
        {soz ? `«${soz}» bo'yicha kitob yo'q.` : "Bu janrda hozircha kitob mavjud emas."} Boshqa
        so'z bilan qidirib ko'ring.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="mt-6 flex h-11 items-center rounded-full border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-300"
      >
        Filtrni tozalash
      </button>
    </div>
  );
}
