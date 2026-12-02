import { m } from "framer-motion";
import { BookMarked, Clock3, RefreshCw, RotateCcw } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorState, LoadingGrid, PageHeader } from "@/components/ui/PageStates";
import { Toast } from "@/components/ui/Toast";
import { useApiData } from "@/hooks/useApiData";
import { useToast } from "@/hooks/useToast";
import { api, xatoMatni } from "@/lib/api";
import { sana, sanaVaqt } from "@/lib/format";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Ijara, IjaraRoyxati } from "@/types/arm";

/** Backend `MAX_LOAN_EXTENSIONS` bilan mos (config.py). */
const MAX_UZAYTIRISH = 2;

function kunOrtaligi(qiymat: string): number {
  return Math.ceil((new Date(qiymat).getTime() - Date.now()) / 86_400_000);
}

/** Mening kitoblarim: faol ijaralar, muddatini uzaytirish va qaytarish. */
export function MyBooks() {
  const { data, yuklanmoqda, xato, qaytaYuklash, ozgartirish } =
    useApiData<IjaraRoyxati>("/borrows/my");
  const [jarayon, setJarayon] = useState<number | null>(null);
  const { xabar, korsatish } = useToast();

  const amal = async (ijara: Ijara, tur: "qaytarish" | "uzaytirish") => {
    setJarayon(ijara.id);
    try {
      let javob: Ijara;
      if (tur === "qaytarish") {
        javob = await api.post<Ijara>("/borrows/return", { borrow_id: ijara.id });
        korsatish(`«${ijara.book?.title ?? "Kitob"}» qaytarildi.`);
      } else {
        javob = await api.post<Ijara>("/borrows/extend", { borrow_id: ijara.id, days: 7 });
        korsatish("Ijara muddati 7 kunga uzaytirildi.");
      }
      if (data) {
        ozgartirish({
          ...data,
          items: data.items.map((item) => (item.id === javob.id ? javob : item)),
        });
      }
    } catch (error: unknown) {
      korsatish(xatoMatni(error));
    } finally {
      setJarayon(null);
    }
  };

  const faollar = data?.items.filter((item) => item.status !== "returned") ?? [];
  const tugatilganlar = data?.items.filter((item) => item.status === "returned") ?? [];

  return (
    <div>
      <PageHeader
        title="Mening kitoblarim"
        description="Ijaraga olgan kitoblaringiz, ularning muddatlari va qaytarish holati."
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
          icon={<BookMarked className="h-6 w-6" />}
          title="Sizda hozircha kitob yo'q"
          description="Katalogdan kitob tanlab, uni 14 kungacha ijaraga olishingiz mumkin."
        />
      ) : (
        <div className="space-y-8">
          <section>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Faol ijaralar ({faollar.length})
            </h3>
            {faollar.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-white/10">
                Faol ijara yo'q.
              </p>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {faollar.map((ijara, index) => (
                  <IjaraKarti
                    key={ijara.id}
                    ijara={ijara}
                    index={index}
                    jarayon={jarayon === ijara.id}
                    onAmal={amal}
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
                {tugatilganlar.map((ijara, index) => (
                  <IjaraKarti
                    key={ijara.id}
                    ijara={ijara}
                    index={index}
                    jarayon={false}
                    onAmal={amal}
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

function IjaraKarti({
  ijara,
  index,
  jarayon,
  onAmal,
}: {
  ijara: Ijara;
  index: number;
  jarayon: boolean;
  onAmal: (ijara: Ijara, tur: "qaytarish" | "uzaytirish") => void;
}) {
  const qolgan = kunOrtaligi(ijara.due_date);
  const faol = ijara.status !== "returned";
  const kechikkan = faol && qolgan < 0;
  const uzaytirishSoni = ijara.extension_count ?? 0;

  // Backend bilan bir xil qoidalar: muddati o'tgan ijara va limit tugagan holat.
  const uzaytirishHolati = !faol
    ? null
    : kechikkan
      ? "Muddati o'tgan ijarani uzaytirish uchun kutubxonachiga murojaat qiling."
      : uzaytirishSoni >= MAX_UZAYTIRISH
        ? `Uzaytirish limiti tugagan (${MAX_UZAYTIRISH}/${MAX_UZAYTIRISH}).`
        : null;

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
            {ijara.book?.title ?? `Kitob #${ijara.book_id}`}
          </h4>
          <p className="mt-0.5 truncate text-sm text-slate-500 dark:text-slate-400">
            {ijara.book?.author ?? "Muallif noma'lum"}
          </p>
        </div>
        <StatusBadge holat={kechikkan ? "overdue" : ijara.status} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
        <Malumot label="Olingan" value={sana(ijara.borrow_date)} />
        <Malumot label="Qaytarish muddati" value={sana(ijara.due_date)} />
        <Malumot
          label={faol ? (kechikkan ? "Kechikish" : "Qolgan kun") : "Qaytarilgan"}
          value={
            faol
              ? kechikkan
                ? `${Math.abs(qolgan)} kun`
                : `${qolgan} kun`
              : sana(ijara.returned_date)
          }
          xavf={kechikkan}
        />
      </div>

      {ijara.book?.shelf_location ? (
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Javon: <span className="font-medium">{ijara.book.shelf_location}</span>
        </p>
      ) : null}

      {faol ? (
        <div className="mt-5 space-y-2 border-t border-slate-900/[0.06] pt-4 dark:border-white/[0.08]">
          {uzaytirishHolati ? (
            <p className="text-xs text-amber-600 dark:text-amber-400">{uzaytirishHolati}</p>
          ) : null}
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              disabled={jarayon || Boolean(uzaytirishHolati)}
              onClick={() => onAmal(ijara, "uzaytirish")}
              title={
                uzaytirishHolati ?? `Muddatni 7 kunga uzaytirish (${uzaytirishSoni}/${MAX_UZAYTIRISH})`
              }
            >
              <Clock3 className="h-4 w-4" />
              7 kun uzaytirish
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="flex-1"
              disabled={jarayon}
              onClick={() => onAmal(ijara, "qaytarish")}
            >
              <RotateCcw className="h-4 w-4" />
              Qaytarish
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-4 border-t border-slate-900/[0.06] pt-3 text-xs text-slate-400 dark:border-white/[0.08]">
          {ijara.returned_date ? `Qaytarilgan: ${sanaVaqt(ijara.returned_date)}` : "Yopilgan"}
        </p>
      )}
    </m.div>
  );
}

function Malumot({
  label,
  value,
  xavf,
}: {
  label: string;
  value: string;
  xavf?: boolean;
}) {
  return (
    <div className="rounded-xl bg-slate-900/[0.035] p-3 dark:bg-white/[0.05]">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd
        className={cn(
          "mt-1 font-semibold text-slate-800 dark:text-slate-100",
          xavf && "text-rose-600 dark:text-rose-400",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
