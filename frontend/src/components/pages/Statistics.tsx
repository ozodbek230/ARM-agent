import { m } from "framer-motion";
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  Library,
  RefreshCw,
  Timer,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { ErrorState, LoadingGrid, PageHeader } from "@/components/ui/PageStates";
import { useApiData } from "@/hooks/useApiData";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Statistika } from "@/types/arm";

/** Statistika (Admin/Librarian). */
export function Statistics() {
  const { data, yuklanmoqda, xato, qaytaYuklash } = useApiData<Statistika>("/borrows/stats");

  const kartalar = data
    ? [
        { label: "Foydalanuvchilar", value: data.total_users, icon: Users, rang: "text-brand-500" },
        { label: "Kitoblar", value: data.total_books, icon: Library, rang: "text-accent-500" },
        { label: "Jami ijaralar", value: data.total_borrows, icon: BookMarked, rang: "text-violet-400" },
        { label: "Faol ijaralar", value: data.active_borrows, icon: BookOpen, rang: "text-emerald-500" },
        { label: "Muddati o'tgan", value: data.overdue_borrows, icon: AlertTriangle, rang: "text-rose-500" },
        { label: "Jami bronlar", value: data.total_reservations, icon: Timer, rang: "text-amber-500" },
        { label: "Faol bronlar", value: data.active_reservations, icon: Timer, rang: "text-brand-400" },
      ]
    : [];

  return (
    <div>
      <PageHeader
        title="Statistika"
        description="Kutubxona faoliyati bo'yicha umumiy ko'rsatkichlar."
        action={
          <Button variant="outline" onClick={qaytaYuklash} disabled={yuklanmoqda}>
            <RefreshCw className={cn("h-4 w-4", yuklanmoqda && "animate-spin")} />
            Yangilash
          </Button>
        }
      />

      {xato ? (
        <ErrorState xato={xato} onRetry={qaytaYuklash} />
      ) : yuklanmoqda && !data ? (
        <LoadingGrid count={6} />
      ) : data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kartalar.map((karta, index) => (
            <m.div
              key={karta.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={safeTransition({ duration: 0.25, delay: Math.min(index * 0.04, 0.3) })}
              className="glass rounded-2xl p-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{karta.label}</p>
                  <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                    {karta.value.toLocaleString("uz-UZ")}
                  </p>
                </div>
                <span className={cn("grid h-10 w-10 place-items-center rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.06]", karta.rang)}>
                  <karta.icon className="h-5 w-5" />
                </span>
              </div>
            </m.div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
