import { m } from "framer-motion";
import { RefreshCw, Users, XCircle } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorState, LoadingGrid, PageHeader } from "@/components/ui/PageStates";
import { Toast } from "@/components/ui/Toast";
import { useApiData } from "@/hooks/useApiData";
import { useToast } from "@/hooks/useToast";
import { api, xatoMatni } from "@/lib/api";
import { cn } from "@/lib/utils";
import { sanaVaqt } from "@/lib/format";
import { safeTransition } from "@/lib/motion";
import type { Bron, BronRoyxati } from "@/types/arm";
import { bronFaolmi } from "@/types/arm";

/** Barcha navbatlar (Admin/Librarian) — bronni bekor qilish amali bilan. */
export function AllReservations() {
  const [skip, setSkip] = useState(0);
  const limit = 20;
  const params = useMemo(() => ({ skip, limit }), [skip, limit]);
  const { data, yuklanmoqda, xato, qaytaYuklash, ozgartirish } = useApiData<BronRoyxati>(
    "/borrows/reservations/all",
    params,
  );
  const { xabar, korsatish } = useToast();
  const [jarayon, setJarayon] = useState<number | null>(null);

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

  return (
    <div>
      <PageHeader
        title="Navbatlar"
        description="Barcha kitob bronlari, navbat tartibi va bekor qilish amali."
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
        <LoadingGrid count={5} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState icon={<Users className="h-6 w-6" />} title="Bron yozuvi yo'q" />
      ) : (
        <>
          <div className="glass overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-slate-900/[0.06] text-xs uppercase tracking-wide text-slate-500 dark:border-white/[0.08] dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">#</th>
                    <th className="px-5 py-3 font-medium">Kitob</th>
                    <th className="px-5 py-3 font-medium">Kitobxon</th>
                    <th className="px-5 py-3 font-medium">Navbat</th>
                    <th className="px-5 py-3 font-medium">Vaqt</th>
                    <th className="px-5 py-3 font-medium">Holat</th>
                    <th className="px-5 py-3 text-right font-medium">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.06]">
                  {data.items.map((bron, index) => (
                    <m.tr
                      key={bron.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={safeTransition({ duration: 0.2, delay: Math.min(index * 0.02, 0.3) })}
                    >
                      <td className="px-5 py-3.5 text-slate-400">{bron.id}</td>
                      <td className="px-5 py-3.5">
                        <span className="block max-w-[220px] truncate font-medium text-slate-800 dark:text-slate-100">
                          {bron.book?.title ?? `Kitob #${bron.book_id}`}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="block max-w-[180px] truncate text-slate-700 dark:text-slate-200">
                          {bron.user?.full_name ?? bron.user?.username ?? `#${bron.user_id}`}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-brand-600 dark:text-brand-400">
                        {bron.queue_position}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-500 dark:text-slate-400">
                        {sanaVaqt(bron.reserved_at)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge holat={bron.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        {bronFaolmi(bron.status) ? (
                          <div className="flex justify-end">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={jarayon === bron.id}
                              onClick={() => void bekorQilish(bron)}
                              className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Bekor qilish
                            </Button>
                          </div>
                        ) : (
                          <span className="block text-right text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </m.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-slate-500 dark:text-slate-400">Jami: {data.total} ta</span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={skip === 0}
                onClick={() => setSkip((value) => Math.max(0, value - limit))}
              >
                Oldingi
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={skip + limit >= data.total}
                onClick={() => setSkip((value) => value + limit)}
              >
                Keyingi
              </Button>
            </div>
          </div>
        </>
      )}

      <Toast xabar={xabar} />
    </div>
  );
}
