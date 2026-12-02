import { AnimatePresence, m } from "framer-motion";
import {
  ArrowRight,
  Bot,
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
import { KioskChat } from "@/components/kiosk/KioskChat";
import { KioskKeyboard } from "@/components/kiosk/KioskKeyboard";
import { KioskSearchBar } from "@/components/kiosk/KioskSearchBar";
import { vaqtSana } from "@/components/kiosk/kioskUtils";
import { useKitoblar } from "@/hooks/useKitoblar";
import { api, xatoMatni } from "@/lib/api";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Kitob } from "@/types/book";

type Bosqich = "xushkelibsiz" | "katalog";

/** Harakatsizlikdan keyin bosh ekranga qaytish (ms). */
const BOSH_HOLAT_MS = 60_000;

/**
 * Kiosk — to'liq ekranli, sensorli, mustaqil rejim.
 * Xush kelibsiz → Katalog → Qidiruv/klaviatura → Kitob tafsiloti / AI yordamchi.
 */
export function KioskPage() {
  const [bosqich, setBosqich] = useState<Bosqich>("xushkelibsiz");
  const [soz, setSoz] = useState("");
  const [janr, setJanr] = useState<string | null>(null);
  const [klaviatura, setKlaviatura] = useState(false);
  const [tanlangan, setTanlangan] = useState<Kitob | null>(null);
  const [sorovYuborilmoqda, setSorovYuborilmoqda] = useState(false);
  const [chatOchiq, setChatOchiq] = useState(false);
  const [bildirishnoma, setBildirishnoma] = useState<string | null>(null);
  const [hozir, setHozir] = useState(() => new Date());
  const [tolikEkran, setTolikEkran] = useState(false);

  const { kitoblar, total, yuklanmoqda, xato, janrlar, qidiruv, qaytaYuklash } =
    useKitoblar({ limit: 40 });

  const oxirgiHarakat = useRef(Date.now());
  const bildirishnomaTimer = useRef<number | null>(null);

  // Soat.
  useEffect(() => {
    const timer = window.setInterval(() => setHozir(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const boshHolatgaQaytish = useCallback(() => {    setBosqich("xushkelibsiz");
    setKlaviatura(false);
    setTanlangan(null);
    setChatOchiq(false);
    setSoz("");
    setJanr(null);
    qidiruv("", null);
  }, [qidiruv]);

  // 60 soniya harakatsizlikda bosh ekranga qaytish.
  useEffect(() => {
    if (bosqich !== "katalog") return;
    const timer = window.setInterval(() => {
      if (Date.now() - oxirgiHarakat.current > BOSH_HOLAT_MS) {
        boshHolatgaQaytish();
      }
    }, 2_000);
    return () => window.clearInterval(timer);
  }, [bosqich, boshHolatgaQaytish]);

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
    bildirishnomaTimer.current = window.setTimeout(() => setBildirishnoma(null), 4_000);
  }, []);

  // "Ijaraga olish so'rovi" — backendga yuboriladi va kutubxonachi panelida ko'rinadi.
  const sorovYuborish = async (kitob: Kitob) => {
    if (sorovYuborilmoqda) return;
    setSorovYuborilmoqda(true);
    try {
      await api.post(
        "/requests",
        { book_id: kitob.id },
        { skipAuth: true },
      );
      setTanlangan(null);
      xabar(`«${kitob.title}» uchun so'rov yuborildi. Kutubxonachi yoniga murojaat qiling.`);
    } catch (error: unknown) {
      xabar(xatoMatni(error));
    } finally {
      setSorovYuborilmoqda(false);
    }
  };

  const boshlash = () => {
    harakat();
    oxirgiHarakat.current = Date.now();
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
          <button
            type="button"
            onClick={() => (bosqich === "katalog" ? boshHolatgaQaytish() : boshlash())}
            className="flex items-center gap-3 text-left"
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 text-white shadow-lg shadow-blue-500/25">
              <LibraryBig className="h-6 w-6" strokeWidth={1.9} />
            </span>
            <div className="leading-tight">
              <p className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                Axborot Resurs Markazi
              </p>
              <p className="text-xs font-medium text-slate-400">Kutubxona kioski</p>
            </div>
          </button>

          <div className="flex items-center gap-4 sm:gap-6">
            <button
              type="button"
              onClick={() => {
                harakat();
                setChatOchiq(true);
              }}
              aria-label="AI yordamchi"
              title="AI yordamchi"
              className="flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-4 text-sm font-bold text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
            >
              <Bot className="h-5 w-5 text-cyan-300" />
              <span className="hidden sm:inline">AI yordamchi</span>
            </button>

            <button
              type="button"
              onClick={tolikEkranAlmashtir}
              aria-label={tolikEkran ? "To'liq ekrandan chiqish" : "To'liq ekran"}
              title={tolikEkran ? "To'liq ekrandan chiqish" : "To'liq ekran"}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.07] text-slate-300 transition-colors hover:bg-white/15 hover:text-white"
            >
              {tolikEkran ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
            </button>

            <div className="text-right leading-tight">
              <p className="text-xl font-extrabold tabular-nums tracking-tight text-white sm:text-2xl">
                {vaqt.vaqt}
              </p>
              <p className="text-xs font-medium text-slate-400">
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
            className="relative z-10 flex min-h-[calc(100vh-104px)] flex-col items-center justify-center px-6 pb-16 text-center"
          >
            <m.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={safeTransition({ duration: 0.7, ease: [0.22, 1, 0.36, 1] })}
              className="kiosk-container flex flex-col items-center"
            >
              <span className="kiosk-card mb-8 grid h-24 w-24 place-items-center rounded-[28px] border-white/20">
                <BookOpen className="h-11 w-11 text-cyan-300" strokeWidth={1.6} />
              </span>

              <p className="text-sm font-extrabold uppercase tracking-[0.22em] text-cyan-300">
                Kutubxona katalogi
              </p>
              <h1 className="kiosk-text-title mt-5 max-w-4xl text-5xl text-white sm:text-6xl lg:text-[84px]">
                Bilim olamiga
                <br />
                <span className="kiosk-shimmer">xush kelibsiz.</span>
              </h1>
              <p className="mt-7 max-w-2xl text-lg leading-relaxed text-slate-300 sm:text-2xl">
                Kerakli kitobni toping, mavjudligini tekshiring va javon manzilini bilib oling.
              </p>

              <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
                <m.button
                  type="button"
                  onClick={boshlash}
                  whileTap={{ scale: 0.97 }}
                  className="kiosk-action flex h-16 items-center gap-3 rounded-full px-10 text-lg font-extrabold sm:text-xl"
                >
                  Katalogni ochish
                  <ArrowRight className="h-6 w-6" />
                </m.button>
                <m.button
                  type="button"
                  onClick={() => setChatOchiq(true)}
                  whileTap={{ scale: 0.97 }}
                  className="kiosk-card flex h-16 items-center gap-3 rounded-full px-8 text-lg font-bold text-white"
                >
                  <Bot className="h-6 w-6 text-cyan-300" />
                  AI yordamchi
                </m.button>
              </div>

              <div className="mt-9 flex items-center gap-2 text-sm text-slate-500">
                <span className="kiosk-breath h-2 w-2 rounded-full bg-cyan-400" />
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
            className="relative z-10 pb-20"
          >
            <div className="kiosk-container px-6 sm:px-10">
              {/* Sarlavha */}
              <div className="mt-2 flex flex-wrap items-end justify-between gap-4 sm:mt-4">
                <div>
                  <h1 className="kiosk-text-large text-4xl text-white sm:text-5xl">Katalog</h1>
                  <p className="mt-2 text-base font-medium text-slate-400">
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
                  className="kiosk-card kiosk-card-interactive flex h-12 items-center gap-2 rounded-full px-5 text-sm font-bold text-slate-200"
                >
                  <RefreshCw className={cn("h-4 w-4", yuklanmoqda && "animate-spin")} />
                  Yangilash
                </button>
              </div>

              {/* Qidiruv */}
              <div className="mt-7">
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
                <div className="no-scrollbar mt-5 flex gap-2.5 overflow-x-auto pb-2">
                  <button
                    type="button"
                    data-active={janr === null}
                    onClick={() => janrTanlash(null)}
                    className="kiosk-chip h-12 shrink-0 rounded-2xl px-5 text-sm font-bold"
                  >
                    Barchasi
                  </button>
                  {janrlar.map((nom) => (
                    <button
                      key={nom}
                      type="button"
                      data-active={janr === nom}
                      onClick={() => janrTanlash(nom)}
                      className="kiosk-chip h-12 shrink-0 rounded-2xl px-5 text-sm font-bold"
                    >
                      {nom}
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Natijalar */}
              <div className="mt-8">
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
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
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

              {/* Pastki ishora */}
              <div className="mt-10 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Sparkles className="h-4 w-4" />
                Kitobni tanlash uchun kartaga teging
                <ChevronRight className="h-4 w-4" />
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
            className="kiosk-card fixed inset-x-0 bottom-0 z-40 rounded-t-[32px] border-b-0 px-4 py-5 sm:px-8"
            style={{ background: "rgba(13, 18, 48, 0.96)" }}
          >
            <div className="kiosk-container">
              <div className="mb-4 flex items-center justify-between gap-4 px-1">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Search className="h-5 w-5 shrink-0 text-cyan-300" />
                  <p className="truncate text-base font-bold text-white">
                    {soz || <span className="font-medium text-slate-500">Qidiruv matni…</span>}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-medium text-slate-500">{soz.length}/60</span>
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
              void sorovYuborish(kitob);
            }}
            yuborilmoqda={sorovYuborilmoqda}
          />
        ) : null}
      </AnimatePresence>

      {/* AI yordamchi */}
      <AnimatePresence>
        {chatOchiq ? (
          <KioskChat
            key="ai-chat"
            ochilgan={chatOchiq}
            onClose={() => setChatOchiq(false)}
            onKitobTanla={(kitob) => {
              setChatOchiq(false);
              setTanlangan(kitob);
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
            className="kiosk-card fixed inset-x-4 bottom-6 z-[80] mx-auto flex max-w-xl items-start gap-3 rounded-2xl px-5 py-4 text-sm font-medium text-white sm:inset-x-auto sm:right-8"
            style={{ background: "rgba(13, 18, 48, 0.94)" }}
          >
            <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
            <span className="leading-snug">{bildirishnoma}</span>
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function YuklanishSkeleti() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: 10 }).map((_, index) => (
        <div key={index} className="kiosk-card animate-pulse rounded-3xl p-3">
          <div className="aspect-[3/4] w-full rounded-2xl bg-white/10" />
          <div className="mt-4 h-4 w-4/5 rounded bg-white/10" />
          <div className="mt-2 h-3 w-3/5 rounded bg-white/[0.07]" />
          <div className="mt-3 h-3 w-2/5 rounded bg-white/[0.05]" />
        </div>
      ))}
    </div>
  );
}

function XatoHolat({ xato, onRetry }: { xato: string; onRetry: () => void }) {
  return (
    <div className="kiosk-card flex flex-col items-center justify-center rounded-[32px] px-6 py-20 text-center">
      <p className="text-xl font-extrabold text-white">Ma'lumotlarni yuklab bo'lmadi</p>
      <p className="mt-2 max-w-md text-sm text-slate-400">{xato}</p>
      <button
        type="button"
        onClick={onRetry}
        className="kiosk-action mt-7 flex h-12 items-center gap-2 rounded-full px-7 text-sm font-bold"
      >
        <RefreshCw className="h-4 w-4" />
        Qayta urinish
      </button>
    </div>
  );
}

function BoshHolat({ soz, onClear }: { soz: string; onClear: () => void }) {
  return (
    <div className="kiosk-card flex flex-col items-center justify-center rounded-[32px] px-6 py-20 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white/10">
        <Search className="h-7 w-7 text-slate-400" />
      </span>
      <p className="mt-6 text-xl font-extrabold text-white">Hech narsa topilmadi</p>
      <p className="mt-2 max-w-md text-sm text-slate-400">
        {soz ? `«${soz}» bo'yicha kitob yo'q.` : "Bu janrda hozircha kitob mavjud emas."} Boshqa so'z
        bilan qidirib ko'ring.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="kiosk-card mt-7 flex h-12 items-center rounded-full px-7 text-sm font-bold text-white"
      >
        Filtrni tozalash
      </button>
    </div>
  );
}
