import { m } from "framer-motion";
import { PanelLeft, X } from "lucide-react";

import { menyuRolgaMos } from "@/constants/menu";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "@/hooks/useRouter";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
}: {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}) {
  const { path, navigate } = useRouter();
  const { user } = useAuth();
  const guruhlar = menyuRolgaMos(user?.role);
  const barTransition = safeTransition({ type: "spring", stiffness: 420, damping: 34 });

  return (
    <>
      <div
        aria-hidden
        onClick={onCloseMobile}
        className={cn(
          "fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-slate-900/[0.06] bg-white/70 backdrop-blur-xl transition-[transform,width] duration-300 will-change-transform dark:border-white/[0.07] dark:bg-ink-950/60 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "lg:w-[72px]" : "lg:w-[248px]",
        )}
      >
        <div className="flex h-16 shrink-0 items-center gap-2.5 px-4">
          <div className="min-w-0 flex-1">
            {!collapsed ? (
              <p className="truncate text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                Axborot Resurs Markazi
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Yopish"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-900/5 dark:hover:bg-white/10 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="no-scrollbar flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {guruhlar.map((group) => (
            <div key={group.id} className="space-y-0.5">
              {!collapsed ? (
                <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
                  {group.title}
                </p>
              ) : null}
              {group.items.map((item) => {
                const faol = path === item.path;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={collapsed ? item.label : undefined}
                    onClick={() => {
                      navigate(item.path);
                      onCloseMobile();
                    }}
                    className={cn(
                      "group relative flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                      collapsed ? "lg:justify-center lg:px-0" : "",
                      faol
                        ? "text-slate-900 dark:text-white"
                        : "text-slate-500 hover:bg-slate-900/[0.04] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white",
                    )}
                  >
                    {faol ? (
                      <m.span
                        layoutId="sidebarFaolFon"
                        className="absolute inset-0 rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.08]"
                        transition={barTransition}
                      />
                    ) : null}
                    <Icon className="relative z-10 h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                    {!collapsed ? <span className="relative z-10 truncate">{item.label}</span> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="hidden shrink-0 p-3 lg:block">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Menyuni ochish" : "Menyuni yig'ish"}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-xl text-xs font-medium text-slate-400 transition-colors hover:bg-slate-900/[0.04] hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
          >
            <PanelLeft
              className={cn("h-4 w-4 transition-transform duration-300", collapsed && "rotate-180")}
            />
          </button>
        </div>
      </aside>
    </>
  );
}
