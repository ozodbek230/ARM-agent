import { m } from "framer-motion";
import { Check, Inbox, RefreshCw, X } from "lucide-react";
import { useMemo, useState } from "react";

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

/** Backend `BookRequestResponse` tuzilmasi. */
interface Sorov {
  id: number;
  book_id: number;
  user_id: number | null;
  note: string | null;
  status: string;
  created_at: string;
  handled_at: string | null;
  book?: { id: number; title: string; author: string; shelf_location: string } | null;
  user?: { id: number; username: string; full_name: string | null } | null;
}

interface SorovlarRoyxati {
  items: Sorov[];
  total: number;
  skip: number;
  limit: number;
}

type Filtr = "pending" | "fulfilled" | "cancelled" | "";

const FILTRLAR: { qiymat: Filtr; nomi: string }[] = [
  { qiymat: "pending", nomi: "Yangi" },
  { qiymat: "fulfilled", nomi: "Bajarilgan" },
  { qiymat: "cancelled", nomi: "Bekor qilingan" },
  { qiymat: "", nomi: "Barchasi" },
];

/** Kiosk so'rovlari (Admin/Librarian) — kitob berish yoki rad etish. */
export function BookRequests() {
  const [filtr, setFiltr] = useState<Filtr>("pending");
  const [skip, setSkip] = useState(0);
  const limit = 20;
  const params = useMemo(
    () => ({ skip, limit, status: filtr || undefined }),
    [skip, limit, filtr],
  );
  const { data, yuklanmoqda, xato, qaytaYuklash, ozgartirish } =
    useApiData<SorovlarRoyxati>("/requests", params);
  const { xabar, korsatish } = useToast();
  const [jarayon, setJarayon] = useState<number | null>(null);

  const yangilash = async (sorov: Sorov, holat: "fulfilled" | "cancelled") => {
    setJarayon(sorov.id);
    try {
      const javob = await api.patch<Sorov>(`/requests/${sorov.id}`, { status: holat });
      if (data) {
        // "Yangi" filtrida yopilgan so'rov ro'yxatdan chiqadi.
        ozgartirish(
          filtr === "pending"
            ? {
                items: data.items.filter((item) => item.id !== javob.id),
                total: Math.max(0, data.total - 1),
                skip: data.skip,
                limit: data.limit,
              }
            : {
                ...data,
                items: data.items.map((item) => (item.id === javob.id ? javob : item)),
              },
        );
      }
      korsatish(
        holat === "fulfilled"
          ? `«${sorov.book?.title ?? "Kitob"}» so'rovi bajarilgan deb belgilandi.`
          : `«${sorov.book?.title ?? "Kitob"}» so'rovi bekor qilindi.`,
      );
    } catch (error: unknown) {
      korsatish(xatoMatni(error));
    } finally {
      setJarayon(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Kiosk so'rovlari"
        description="Kioskda «Ijaraga olish so'rovi» tugmasi orqali yuborilgan so'rovlar."
        action={
          <Button variant="outline" onClick={qaytaYuklash} disabled={yuklanmoqda}>
            <RefreshCw className={cn("h-4 w-4", yuklanmoqda && "animate-spin")} />
            Yangilash
          </Button>
        }
      />

      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {FILTRLAR.map((item) => (
          <button
            key={item.nomi}
            type="button"
            onClick={() => {
              setFiltr(item.qiymat);
              setSkip(0);
            }}
            className={cn(
              "h-9 shrink-0 rounded-full px-4 text-xs font-medium transition-colors",
              filtr === item.qiymat
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                : "bg-slate-900/[0.05] text-slate-600 hover:bg-slate-900/10 dark:bg-white/[0.07] dark:text-slate-300 dark:hover:bg-white/[0.12]",
            )}
          >
            {item.nomi}
          </button>
        ))}
      </div>

      {xato ? (
        <ErrorState xato={xato} onRetry={qaytaYuklash} />
      ) : yuklanmoqda && !data ? (
        <LoadingGrid count={4} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-6 w-6" />}
          title="So'rov yo'q"
          description={
            filtr === "pending"
              ? "Hozircha ko'rilmagan kiosk so'rovi yo'q."
              : "Bu holatda so'rov topilmadi."
          }
        />
      ) : (
        <>
          <div className="glass overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-slate-900/[0.06] text-xs uppercase tracking-wide text-slate-500 dark:border-white/[0.08] dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">#</th>
                    <th className="px-5 py-3 font-medium">Kitob</th>
                    <th className="px-5 py-3 font-medium">Javon</th>
                    <th className="px-5 py-3 font-medium">Izoh</th>
                    <th className="px-5 py-3 font-medium">Vaqt</th>
                    <th className="px-5 py-3 font-medium">Holat</th>
                    <th className="px-5 py-3 text-right font-medium">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.06]">
                  {data.items.map((sorov, index) => (
                    <m.tr
                      key={sorov.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={safeTransition({ duration: 0.2, delay: Math.min(index * 0.02, 0.3) })}
                    >
                      <td className="px-5 py-3.5 text-slate-400">{sorov.id}</td>
                      <td className="px-5 py-3.5">
                        <span className="block max-w-[240px] truncate font-medium text-slate-800 dark:text-slate-100">
                          {sorov.book?.title ?? `Kitob #${sorov.book_id}`}
                        </span>
                        <span className="block max-w-[240px] truncate text-xs text-slate-500">
                          {sorov.book?.author ?? ""}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-500 dark:text-slate-400">
                        {sorov.book?.shelf_location ?? "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="block max-w-[180px] truncate text-slate-600 dark:text-slate-300">
                          {sorov.note ?? "—"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-500 dark:text-slate-400">
                        {sanaVaqt(sorov.created_at)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge holat={sorov.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        {sorov.status === "pending" ? (
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={jarayon === sorov.id}
                              onClick={() => void yangilash(sorov, "fulfilled")}
                              title="Kitob berildi"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Berildi
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={jarayon === sorov.id}
                              onClick={() => void yangilash(sorov, "cancelled")}
                              className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                              title="So'rovni rad etish"
                            >
                              <X className="h-3.5 w-3.5" />
                              Rad etish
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
