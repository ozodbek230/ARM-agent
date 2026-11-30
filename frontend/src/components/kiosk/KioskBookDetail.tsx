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
}

/** Kitob tafsiloti — Apple uslubidagi to'liq ekranli shisha panel. */
export function KioskBookDetail({ kitob, onClose, onReserve }: KioskBookDetailProps) {
  const holat = HOLAT_USLUBI[kitob.status];
  const mavjud = kitob.status === "available";

  // Escape bilan yopish.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <m.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={safeTransition({ duration: 0.25 })}
    >
      <button
        type="button"
        aria-label="Yopish"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/25 backdrop-blur-sm"
      />

      <m.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={safeTransition({ duration: 0.42, ease: [0.22, 1, 0.36, 1] })}
        className="kiosk-card relative z-10 flex w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white/90 sm:flex-row"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Yopish"
          className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/5 text-slate-500 transition-colors hover:bg-slate-900/10 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Muqova */}
        <div className="flex shrink-0 items-center justify-center bg-slate-50/60 p-6 sm:w-[38%] sm:p-8">
          <div
            className={cn(
              "relative flex aspect-[3/4] w-full max-w-[190px] items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br shadow-lg shadow-slate-900/10",
              muqovaGradient(kitob.title),
            )}
          >
            <span
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/20"
            />
            <span aria-hidden className="absolute inset-y-0 left-0 w-2 bg-black/10" />
            <span className="relative text-4xl font-semibold tracking-tight text-white drop-shadow-sm">
              {boshHarflar(kitob.title)}
            </span>
          </div>
        </div>

        {/* Ma'lumotlar */}
        <div className="flex min-w-0 flex-1 flex-col p-6 sm:p-8">
          <span
            className={cn(
              "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
              holat.chip,
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", holat.dot)} />
            {holat.label}
          </span>

          <h2 className="kiosk-text-large mt-4 text-2xl text-slate-900 sm:text-[28px]">
            {kitob.title}
          </h2>
          <p className="mt-1.5 text-base text-slate-500">{kitob.author}</p>

          {kitob.description ? (
            <p className="mt-4 line-clamp-4 text-sm leading-relaxed text-slate-600">
              {kitob.description}
            </p>
          ) : null}

          <dl className="mt-5 grid grid-cols-2 gap-3">
            <Malumot ikonka={Tag} nomi="Janr" qiymat={kitob.genre} />
            <Malumot ikonka={Calendar} nomi="Nashr yili" qiymat={String(kitob.year)} />
            <Malumot
              ikonka={MapPin}
              nomi="Javon"
              qiymat={kitob.shelf_location}
              className="col-span-2"
            />
          </dl>

          <div className="mt-auto pt-6">
            <button
              type="button"
              onClick={() => onReserve(kitob)}
              disabled={!mavjud}
              className={cn(
                "kiosk-action flex h-12 w-full items-center justify-center gap-2 rounded-xl text-base font-semibold",
                !mavjud && "cursor-not-allowed",
              )}
            >
              {mavjud ? (
                <>
                  <BookOpen className="h-4 w-4" />
                  Ijaraga olish
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                "Hozircha mavjud emas"
              )}
            </button>
            <p className="mt-3 text-center text-xs text-slate-400">
              {mavjud
                ? "Kitobni olib ketish uchun kutubxonachi yoniga murojaat qiling."
                : "Kitob band. Navbatga yozilish uchun kutubxonachiga murojaat qiling."}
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
        "rounded-xl border border-slate-900/[0.05] bg-white/70 px-3 py-2.5",
        className,
      )}
    >
      <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">
        <Ikonka className="h-3 w-3" />
        {nomi}
      </dt>
      <dd className="mt-1 truncate text-sm font-semibold text-slate-800">{qiymat}</dd>
    </div>
  );
}
