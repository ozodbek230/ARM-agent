import { m } from "framer-motion";
import { ArrowRight, BookOpen, Calendar, MapPin, Tag, UserRound, X } from "lucide-react";
import { useEffect } from "react";

import type { Kitob } from "@/types/book";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { HOLAT_USLUBI, boshHarflar, muqovaGradient } from "./kioskUtils";

interface KioskBookDetailProps {
  kitob: Kitob;
  onClose: () => void;
  onReserve: (kitob: Kitob) => void;
  /** So'rov yuborilayotgan paytda tugma bloklanadi. */
  yuborilmoqda?: boolean;
}

/** Kitob tafsiloti — kiosk ichidagi katta shisha panel. */
export function KioskBookDetail({
  kitob,
  onClose,
  onReserve,
  yuborilmoqda = false,
}: KioskBookDetailProps) {
  const holat = HOLAT_USLUBI[kitob.status];
  const mavjud = kitob.status === "available";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <m.div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={safeTransition({ duration: 0.25 })}
    >
      <button
        type="button"
        aria-label="Yopish"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-md"
      />

      <m.div
        initial={{ opacity: 0, y: 28, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={safeTransition({ duration: 0.42, ease: [0.22, 1, 0.36, 1] })}
        className="kiosk-card relative z-10 flex w-full max-w-4xl flex-col overflow-hidden rounded-[32px] sm:flex-row"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Yopish"
          className="absolute right-5 top-5 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Muqova */}
        <div className="flex shrink-0 items-center justify-center bg-black/20 p-8 sm:w-[38%] sm:p-10">
          <div
            className={cn(
              "relative flex aspect-[3/4] w-full max-w-[230px] items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br shadow-2xl shadow-black/50",
              muqovaGradient(kitob.title),
            )}
          >
            <span
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-white/20"
            />
            <span aria-hidden className="absolute inset-y-0 left-0 w-3 bg-black/20" />
            <span className="relative text-5xl font-extrabold tracking-tight text-white drop-shadow-lg">
              {boshHarflar(kitob.title)}
            </span>
          </div>
        </div>

        {/* Ma'lumotlar */}
        <div className="flex min-w-0 flex-1 flex-col p-7 sm:p-10">
          <span
            className={cn(
              "inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold",
              holat.chip,
            )}
          >
            <span className={cn("h-2 w-2 rounded-full", holat.dot)} />
            {holat.label}
          </span>

          <h2 className="kiosk-text-large mt-5 text-3xl text-white sm:text-4xl">{kitob.title}</h2>
          <p className="mt-2 text-lg text-slate-400">{kitob.author}</p>

          {kitob.description ? (
            <p className="mt-5 line-clamp-4 text-sm leading-relaxed text-slate-300">
              {kitob.description}
            </p>
          ) : null}

          <dl className="mt-6 grid grid-cols-2 gap-3">
            <Malumot ikonka={Tag} nomi="Janr" qiymat={kitob.genre} />
            <Malumot ikonka={Calendar} nomi="Nashr yili" qiymat={String(kitob.year)} />
            <Malumot
              ikonka={MapPin}
              nomi="Javon manzili"
              qiymat={kitob.shelf_location}
              className="col-span-2"
            />
          </dl>

          <div className="mt-auto pt-7">
            <button
              type="button"
              onClick={() => onReserve(kitob)}
              disabled={!mavjud || yuborilmoqda}
              className={cn(
                "kiosk-action flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-bold",
                yuborilmoqda && "opacity-70",
              )}
            >
              {yuborilmoqda ? (
                "Yuborilmoqda…"
              ) : mavjud ? (
                <>
                  <BookOpen className="h-5 w-5" />
                  Ijaraga olish so'rovi
                  <ArrowRight className="h-5 w-5" />
                </>
              ) : (
                "Hozircha mavjud emas"
              )}
            </button>
            <p className="mt-3 text-center text-xs text-slate-500">
              {mavjud
                ? "So'rov kutubxonachi paneliga tushadi va javon yonida bajariladi."
                : "Navbatga yozilish uchun kutubxonachiga murojaat qiling."}
            </p>
          </div>
        </div>
      </m.div>
    </m.div>
  );
}

function Malumot({
  ikonka: Ikonka,
  nomi,
  qiymat,
  className,
}: {
  ikonka: typeof UserRound;
  nomi: string;
  qiymat: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3",
        className,
      )}
    >
      <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
        <Ikonka className="h-3.5 w-3.5" />
        {nomi}
      </dt>
      <dd className="mt-1.5 truncate text-sm font-semibold text-white">{qiymat}</dd>
    </div>
  );
}
