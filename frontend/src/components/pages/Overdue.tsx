import { m } from "framer-motion";
import { AlertTriangle, Clock3, RefreshCw, RotateCcw } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingGrid, PageHeader } from "@/components/ui/PageStates";
import { Toast } from "@/components/ui/Toast";
import { useApiData } from "@/hooks/useApiData";
import { useToast } from "@/hooks/useToast";
import { api, xatoMatni } from "@/lib/api";
import { sana } from "@/lib/format";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Ijara, IjaraRoyxati } from "@/types/arm";

/** Muddati o'tgan kitoblar (Admin/Librarian) — qaytarish va uzaytirish amallari bilan. */
export function Overdue() {
  const { data, yuklanmoqda, xato, qaytaYuklash, ozgartirish } =
    useApiData<IjaraRoyxati>("/borrows/overdue");
  const { xabar, korsatish } = useToast();
  const [jarayon, setJarayon] = useState<number | null>(null);

  const kunHisobla = (qiymat: string) =>
    Math.abs(Math.ceil((new Date(qiymat).getTime() - Date.now()) / 86_400_000));

  const amal = async (ijara: Ijara, tur: "qaytarish" | "uzaytirish") => {
    setJarayon(ijara.id);
    try {
      if (tur === "qaytarish") {
        const javob = await api.post<Ijara>("/borrows/return", { borrow_id: ijara.id });
        korsatish(`«${ijara.book?.title ?? "Kitob"}» qaytarilgan deb belgilandi.`);
        // Qaytarilgan ijara endi bu ro'yxatga tegishli emas.
        if (data) {
          ozgartirish({
            items: data.items.filter((item) => item.id !== javob.id),
            total: Math.max(0, data.total - 1),
          });
        }
      } else {
        const javob = await api.post<Ijara>("/borrows/extend", {
          borrow_id: ijara.id,
          days: 7,
        });
        korsatish(`«${ijara.book?.title ?? "Kitob"}» muddati 7 kunga uzaytirildi.`);
        if (data) {
          ozgartirish({
            ...data,
            items: data.items.map((item) => (item.id === javob.id ? javob : item)),
          });
        }
      }
    } catch (error: unknown) {
      korsatish(xatoMatni(error));
    } finally {
      setJarayon(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Muddati o'tganlar"
        description="Qaytarish muddati o'tib ketgan va hali qaytarilmagan ijaralar."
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
        <LoadingGrid count={4} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle className="h-6 w-6" />}
          title="Kechiktirilgan ijara yo'q"
          description="Barcha kitoblar o'z vaqtida qaytarilgan."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.items.map((ijara, index) => (
            <m.div
              key={ijara.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={safeTransition({ duration: 0.25, delay: Math.min(index * 0.04, 0.3) })}
              className="glass flex flex-col rounded-2xl border-l-4 border-l-rose-500 p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="truncate font-semibold text-slate-900 dark:text-white">
                    {ijara.book?.title ?? `Kitob #${ijara.book_id}`}
                  </h4>
                  <p className="mt-0.5 truncate text-sm text-slate-500 dark:text-slate-400">
                    {ijara.book?.author ?? ""}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-500/20 dark:text-rose-300">
                  {kunHisobla(ijara.due_date)} kun kechikdi
                </span>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Kitobxon</dt>
                  <dd className="mt-1 truncate font-medium text-slate-800 dark:text-slate-100">
                    {ijara.user?.full_name ?? ijara.user?.username ?? `#${ijara.user_id}`}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Muddat tugagan</dt>
                  <dd className="mt-1 font-medium text-slate-800 dark:text-slate-100">
                    {sana(ijara.due_date)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Olingan</dt>
                  <dd className="mt-1 font-medium text-slate-800 dark:text-slate-100">
                    {sana(ijara.borrow_date)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Javon</dt>
                  <dd className="mt-1 truncate font-medium text-slate-800 dark:text-slate-100">
                    {ijara.book?.shelf_location ?? "—"}
                  </dd>
                </div>
              </dl>

              <div className="mt-auto flex justify-end gap-2 border-t border-slate-900/[0.06] pt-4 dark:border-white/[0.08]">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={jarayon === ijara.id}
                  onClick={() => void amal(ijara, "uzaytirish")}
                  title="Muddatni 7 kunga uzaytirish"
                >
                  <Clock3 className="h-3.5 w-3.5" />
                  7 kun
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={jarayon === ijara.id}
                  onClick={() => void amal(ijara, "qaytarish")}
                  title="Qaytarilgan deb belgilash"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Qaytarish
                </Button>
              </div>
            </m.div>
          ))}
        </div>
      )}

      <Toast xabar={xabar} />
    </div>
  );
}
