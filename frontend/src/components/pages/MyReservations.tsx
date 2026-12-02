import { m } from "framer-motion";
import { RefreshCw, Timer, Users, XCircle } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorState, LoadingGrid, PageHeader } from "@/components/ui/PageStates";
import { Toast } from "@/components/ui/Toast";
import { useApiData } from "@/hooks/useApiData";
import { useToast } from "@/hooks/useToast";
import { api, xatoMatni } from "@/lib/api";
import { sanaVaqt } from "@/lib/format";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Bron, BronRoyxati } from "@/types/arm";
import { bronFaolmi } from "@/types/arm";

/** Navbatlarim: bronlar ro'yxati va bekor qilish. */
export function MyReservations() {
  const { data, yuklanmoqda, xato, qaytaYuklash, ozgartirish } =
    useApiData<BronRoyxati>("/borrows/reservations/my");
  const [jarayon, setJarayon] = useState<number | null>(null);
  const { xabar, korsatish } = useToast();

  const bekorQilish = async (bron: Bron) => {
    setJarayon(bron.id);
    try {
      await api.del(`/borrows/reservations/${bron.id}`);
      if (data) {
        ozgartirish({
          ...data,
          items: data.items.map((item) =>
            item.id === bron.id ? { ...item, status: "cancelled" } : item,
          ),
        });
      }
      korsatish(`«${bron.book?.title ?? "Kitob"}» broni bekor qilindi.`);
    } catch (error: unknown) {
      korsatish(xatoMatni(error));
    } finally {
      setJarayon(null);
    }
  };

  const faollar = data?.items.filter((item) => bronFaolmi(item.status)) ?? [];
  const tugatilganlar = data?.items.filter((item) => !bronFaolmi(item.status)) ?? [];

  return (
    <div>
      <PageHeader
        title="Navbatlarim"
        description="Band bo'lgan kitoblar uchun navbatingiz holati va tartib raqami."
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
          icon={<Timer className="h-6 w-6" />}
          title="Siz navbatda yo'qsiz"
          description="Band bo'lgan kitobga navbatga yozilsangiz, u bo'shagach sizga xabar beriladi."
        />
      ) : (
        <div className="space-y-8">
          <section>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Faol navbatlar ({faollar.length})
            </h3>
            {faollar.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-white/10">
                Faol navbat yo'q.
              </p>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {faollar.map((bron, index) => (
                  <BronKarti
                    key={bron.id}
                    bron={bron}
                    index={index}
                    jarayon={jarayon === bron.id}
                    onBekor={bekorQilish}
                  />
                ))}
              </div>
            )}
          </section>

          {tugatilganlar.length > 0 ? (
            <section>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Tarix ({tugatilganlar.length})
              </h3>
              <div className="grid gap-4 lg:grid-cols-2">
                {tugatilganlar.map((bron, index) => (
                  <BronKarti
                    key={bron.id}
                    bron={bron}
                    index={index}
                    jarayon={false}
                    onBekor={bekorQilish}
                  />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}

      <Toast xabar={xabar} />
    </div>
  );
}

function BronKarti({
  bron,
  index,
  jarayon,
  onBekor,
}: {
  bron: Bron;
  index: number;
  jarayon: boolean;
  onBekor: (bron: Bron) => void;
}) {
  const faol = bronFaolmi(bron.status);
  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={safeTransition({ duration: 0.25, delay: Math.min(index * 0.04, 0.3) })}
      className="glass rounded-2xl p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="truncate font-semibold text-slate-900 dark:text-white">
            {bron.book?.title ?? `Kitob #${bron.book_id}`}
          </h4>
          <p className="mt-0.5 truncate text-sm text-slate-500 dark:text-slate-400">
            {bron.book?.author ?? "Muallif noma'lum"}
          </p>
        </div>
        <StatusBadge holat={bron.status} />
      </div>

      <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1.5 rounded-lg bg-slate-900/[0.04] px-3 py-2 dark:bg-white/[0.06]">
          <Users className="h-3.5 w-3.5" />
          Navbat: <strong className="text-slate-800 dark:text-slate-100">{bron.queue_position}</strong>
        </span>
        <span className="flex items-center gap-1.5 rounded-lg bg-slate-900/[0.04] px-3 py-2 dark:bg-white/[0.06]">
          <Timer className="h-3.5 w-3.5" />
          {sanaVaqt(bron.reserved_at)}
        </span>
      </div>

      {bron.status === "notified" ? (
        <p className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          Navbatingiz keldi! Kitob siz uchun saqlanmoqda — «Katalog» bo'limidan ijaraga oling.
        </p>
      ) : null}

      {faol ? (
        <div className="mt-5 border-t border-slate-900/[0.06] pt-4 dark:border-white/[0.08]">
          <Button
            variant="ghost"
            size="sm"
            disabled={jarayon}
            onClick={() => onBekor(bron)}
            className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
          >
            <XCircle className="h-4 w-4" />
            Navbatdan chiqish
          </Button>
        </div>
      ) : null}
    </m.div>
  );
}
