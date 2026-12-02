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

/** Aurora uslubidagi kitob kartasi — katta muqova, nom, muallif va holat. */
export function KioskBookCard({ kitob, index, onOpen }: KioskBookCardProps) {
  const holat = HOLAT_USLUBI[kitob.status];

  return (
    <m.button
      type="button"
      onClick={() => onOpen(kitob)}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={safeTransition({
        duration: 0.42,
        delay: Math.min(index * 0.035, 0.35),
        ease: [0.22, 1, 0.36, 1],
      })}
      className="kiosk-card kiosk-card-interactive group flex flex-col overflow-hidden rounded-3xl p-3 text-left"
    >
      <div
        className={cn(
          "relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br",
          muqovaGradient(kitob.title),
        )}
      >
        <span
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-white/20"
        />
        <span aria-hidden className="absolute inset-y-0 left-0 w-2.5 bg-black/20" />
        <span className="relative px-3 text-center text-3xl font-extrabold tracking-tight text-white drop-shadow-lg lg:text-4xl">
          {boshHarflar(kitob.title)}
        </span>
        <span
          className={cn(
            "absolute right-2.5 top-2.5 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold backdrop-blur-md",
            holat.chip,
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", holat.dot)} />
          {holat.label}
        </span>
      </div>

      <div className="flex min-w-0 flex-col px-1 pb-1 pt-3.5">
        <h3 className="line-clamp-2 text-base font-bold leading-snug tracking-tight text-white lg:text-lg">
          {kitob.title}
        </h3>
        <p className="mt-1 truncate text-sm text-slate-400">{kitob.author}</p>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="truncate rounded-lg bg-white/10 px-2 py-1 text-xs font-medium text-slate-300">
            {kitob.genre}
          </span>
          <span className="shrink-0 text-xs font-medium text-slate-500">{kitob.year}</span>
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{kitob.shelf_location}</span>
        </div>
      </div>
    </m.button>
  );
}
