import { AnimatePresence, m } from "framer-motion";
import { LogOut, Menu } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { ThemeMenu } from "@/components/layout/ThemeMenu";
import { menyuTopish } from "@/constants/menu";
import { ROL_NOMI } from "@/constants/roles";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "@/hooks/useRouter";
import { safeTransition } from "@/lib/motion";

export function Topbar({ onOpenMobile }: { onOpenMobile: () => void }) {
  const { path } = useRouter();
  const { user, logout } = useAuth();
  const [menuOchiq, setMenuOchiq] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOchiq) return;
    const onDocClick = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOchiq(false);
      }
    };
    document.addEventListener("pointerdown", onDocClick);
    return () => document.removeEventListener("pointerdown", onDocClick);
  }, [menuOchiq]);

  const sarlavha = menyuTopish(path)?.label ?? "ARM";
  const ism = user?.full_name || user?.username || "";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-900/[0.06] bg-white/70 backdrop-blur-xl dark:border-white/[0.07] dark:bg-ink-950/60">
      <div className="flex h-16 items-center gap-2 px-3 sm:px-5">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Menyuni ochish"
          onClick={onOpenMobile}
          className="lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <h1 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight text-slate-900 dark:text-white">
          {sarlavha}
        </h1>

        <ThemeMenu />

        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOchiq((value) => !value)}
            aria-expanded={menuOchiq}
            className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 transition-colors hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06]"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-900/[0.06] text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
              {initsiallar(ism)}
            </span>
            <span className="hidden max-w-[140px] truncate text-sm font-medium text-slate-700 sm:block dark:text-slate-200">
              {ism}
            </span>
          </button>

          <AnimatePresence>
            {menuOchiq ? (
              <m.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={safeTransition({ duration: 0.18 })}
                className="absolute right-0 top-[calc(100%+8px)] z-50 w-60 overflow-hidden rounded-2xl border border-slate-900/[0.06] bg-white/95 p-1.5 shadow-xl shadow-slate-900/10 backdrop-blur-2xl dark:border-white/10 dark:bg-ink-850/95 dark:shadow-black/50"
              >
                <div className="px-3 py-2.5">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{ism}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                    {user ? ROL_NOMI[user.role] ?? user.role : ""}
                  </p>
                </div>
                <div className="my-1 h-px bg-slate-900/[0.06] dark:bg-white/10" />
                <button
                  type="button"
                  onClick={logout}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <LogOut className="h-4 w-4" />
                  Chiqish
                </button>
              </m.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}

function initsiallar(ism: string): string {
  return ism
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((qism) => qism[0]?.toUpperCase() ?? "")
    .join("");
}
