import { m } from "framer-motion";
import { ClipboardList, Clock3, RefreshCw, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorState, LoadingGrid, PageHeader } from "@/components/ui/PageStates";
import { Toast } from "@/components/ui/Toast";
import { useApiData } from "@/hooks/useApiData";
import { useToast } from "@/hooks/useToast";
import { api, xatoMatni } from "@/lib/api";
import { cn } from "@/lib/utils";
import { sana } from "@/lib/format";
import { safeTransition } from "@/lib/motion";
import type { Ijara, IjaraRoyxati } from "@/types/arm";

/** Barcha ijaralar (Admin/Librarian) — qaytarish va muddatni uzaytirish amallari bilan. */
export function AllBorrows() {
  const [skip, setSkip] = useState(0);
  const limit = 20;
  const params = useMemo(() => ({ skip, limit }), [skip, limit]);
  const { data, yuklanmoqda, xato, qaytaYuklash, ozgartirish } = useApiData<IjaraRoyxati>(
    "/borrows/all",
    params,
  );
  const [jarayon, setJarayon] = useState<number | null>(null);
  const { xabar: bildirishnoma, korsatish: xabar } = useToast();

  const amal = async (ijara: Ijara, tur: "qaytarish" | "uzaytirish") => {
    setJarayon(ijara.id);
    try {
      const javob =
        tur === "qaytarish"
          ? await api.post<Ijara>("/borrows/return", { borrow_id: ijara.id })
          : await api.post<Ijara>("/borrows/extend", { borrow_id: ijara.id, days: 7 });

      if (data) {
        ozgartirish({
          ...data,
          items: data.items.map((item) => (item.id === javob.id ? javob : item)),
        });
      }
      xabar(
        tur === "qaytarish"
          ? `«${ijara.book?.title ?? "Kitob"}» qaytarilgan deb belgilandi.`
          : `«${ijara.book?.title ?? "Kitob"}» muddati 7 kunga uzaytirildi.`,
      );
    } catch (error: unknown) {
      xabar(xatoMatni(error));
    } finally {
      setJarayon(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Barcha ijaralar"
        description="Tizimdagi barcha ijara yozuvlari. Qaytarish va muddatni uzaytirish shu yerdan bajariladi."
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
        <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="Ijara yozuvi yo'q" />
      ) : (
        <>
          <div className="glass overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="border-b border-slate-900/[0.06] text-xs uppercase tracking-wide text-slate-500 dark:border-white/[0.08] dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">#</th>
                    <th className="px-5 py-3 font-medium">Kitob</th>
                    <th className="px-5 py-3 font-medium">Foydalanuvchi</th>
                    <th className="px-5 py-3 font-medium">Olingan</th>
                    <th className="px-5 py-3 font-medium">Muddat</th>
                    <th className="px-5 py-3 font-medium">Holat</th>
                    <th className="px-5 py-3 text-right font-medium">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.06]">
                  {data.items.map((ijara, index) => {
                    const faol = ijara.status !== "returned";
                    return (
                      <m.tr
                        key={ijara.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={safeTransition({ duration: 0.2, delay: Math.min(index * 0.02, 0.3) })}
                      >
                        <td className="px-5 py-3.5 text-slate-400">{ijara.id}</td>
                        <td className="px-5 py-3.5">
                          <span className="block max-w-[220px] truncate font-medium text-slate-800 dark:text-slate-100">
                            {ijara.book?.title ?? `Kitob #${ijara.book_id}`}
                          </span>
                          <span className="block max-w-[220px] truncate text-xs text-slate-500">
                            {ijara.book?.author ?? ""}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="block max-w-[180px] truncate text-slate-700 dark:text-slate-200">
                            {ijara.user?.full_name ?? ijara.user?.username ?? `#${ijara.user_id}`}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-slate-500 dark:text-slate-400">
                          {sana(ijara.borrow_date)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-slate-500 dark:text-slate-400">
                          {sana(ijara.due_date)}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge holat={ijara.status} />
                        </td>
                        <td className="px-5 py-3.5">
                          {faol ? (
                            <div className="flex justify-end gap-1.5">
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
                          ) : (
                            <span className="block text-right text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </m.tr>
                    );
                  })}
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

      <Toast xabar={bildirishnoma} />
    </div>
  );
}
