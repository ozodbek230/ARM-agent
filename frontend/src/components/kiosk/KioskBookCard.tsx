import { m } from "framer-motion";
import { MapPin } from "lucide-react";

import type { Kitob } from "@/types/book";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { HOLAT_USLUBI, boshHarflar, muqovaGradient } from "./kioskUtils";

interface KioskBookCardProps {
  kitob: Kitob;
  index: number;
  onOpen: (kitob: Kitob) => void;
}

/** Apple Books uslubidagi kitob kartasi — muqova, nom, muallif va holat. */
export function KioskBookCard({ kitob, index, onOpen }: KioskBookCardProps) {
  const holat = HOLAT_USLUBI[kitob.status];

  return (
    <m.button
      type="button"
      onClick={() => onOpen(kitob)}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={safeTransition({
        duration: 0.4,
        delay: Math.min(index * 0.03, 0.3),
        ease: [0.22, 1, 0.36, 1],
      })}
      className="kiosk-card kiosk-card-interactive group flex flex-col overflow-hidden rounded-2xl p-2.5 text-left"
    >
      <div
        className={cn(
          "relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br",
          muqovaGradient(kitob.title),
        )}
      >
        {/* Nozik yorug'lik qatlami — muqovaga chuqurlik beradi */}
        <span
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/20"
        />
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-2 bg-black/10"
        />
        <span className="relative px-2 text-center text-2xl font-semibold tracking-tight text-white drop-shadow-sm sm:text-3xl">
          {boshHarflar(kitob.title)}
        </span>
        <span
          className={cn(
            "absolute right-2 top-2 flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md",
            "border-white/40 bg-white/80",
            holat.chip,
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", holat.dot)} />
          {holat.label}
        </span>
      </div>

      <div className="flex min-w-0 flex-col px-1 pb-1 pt-3">
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug tracking-tight text-slate-900">
          {kitob.title}
        </h3>
        <p className="mt-1 truncate text-[13px] text-slate-500">{kitob.author}</p>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="truncate rounded-md bg-slate-900/[0.04] px-1.5 py-0.5 text-[11px] font-medium text-slate-500">
            {kitob.genre}
          </span>
          <span className="shrink-0 text-[11px] font-medium text-slate-400">{kitob.year}</span>
        </div>
        <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="truncate">{kitob.shelf_location}</span>
        </div>
      </div>
    </m.button>
  );
}
