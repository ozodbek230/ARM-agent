import { AnimatePresence, m } from "framer-motion";
import { Check, Moon, Palette, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ACCENTS, THEME_MODES } from "@/constants/themes";
import { useTheme } from "@/contexts/ThemeContext";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function ThemeMenu({ align = "right" }: { align?: "left" | "right" }) {
  const { theme, accent, setTheme, setAccent } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const faolRang = ACCENTS.find((item) => item.id === accent) ?? ACCENTS[0];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Tema va rang"
        aria-expanded={open}
        className="flex h-10 items-center gap-2 rounded-xl border border-white/50 bg-white/50 px-2.5 text-slate-600 backdrop-blur-md transition-colors hover:border-brand-300 hover:text-brand-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-brand-400/50 dark:hover:text-brand-200"
      >
        <Palette className="h-4 w-4" />
        <span
          className="h-3.5 w-3.5 rounded-full ring-2 ring-white/80 dark:ring-white/20"
          style={{
            background: `linear-gradient(135deg, ${faolRang.swatch}, ${faolRang.swatch2})`,
          }}
        />
      </button>

      <AnimatePresence>
        {open ? (
          <m.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={safeTransition({ duration: 0.2 })}
            className={cn(
              "absolute top-[calc(100%+10px)] z-[70] w-64 overflow-hidden rounded-2xl border border-white/60 bg-white/85 p-3 shadow-2xl shadow-slate-900/10 backdrop-blur-2xl dark:border-white/10 dark:bg-ink-850/90 dark:shadow-black/60",
              align === "right" ? "right-0" : "left-0",
            )}
          >
            <p className="px-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Ko'rinish
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {THEME_MODES.map((mode) => {
                const Icon = mode.id === "dark" ? Moon : Sun;
                const faol = theme === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setTheme(mode.id)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors",
                      faol
                        ? "border-brand-400/60 bg-brand-500/10 text-brand-700 dark:text-brand-200"
                        : "border-slate-200/70 text-slate-500 hover:bg-slate-900/5 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/10",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {mode.label}
                  </button>
                );
              })}
            </div>

            <p className="mt-3 px-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Rang
            </p>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {ACCENTS.map((item) => {
                const faol = accent === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAccent(item.id)}
                    className={cn(
                      "group flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition-colors",
                      faol
                        ? "border-brand-400/60 bg-brand-500/10 text-slate-800 dark:text-white"
                        : "border-slate-200/70 text-slate-500 hover:bg-slate-900/5 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/10",
                    )}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white/80 dark:ring-white/15"
                      style={{
                        background: `linear-gradient(135deg, ${item.swatch}, ${item.swatch2})`,
                      }}
                    />
                    <span className="truncate">{item.label}</span>
                    {faol ? (
                      <Check className="ml-auto h-3 w-3 shrink-0 text-brand-600 dark:text-brand-300" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
