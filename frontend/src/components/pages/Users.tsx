import { m } from "framer-motion";
import { RefreshCw, Search, ShieldCheck, UserCheck, UserX, Users as UsersIcon, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingGrid, PageHeader } from "@/components/ui/PageStates";
import { Toast } from "@/components/ui/Toast";
import { useApiData } from "@/hooks/useApiData";
import { useToast } from "@/hooks/useToast";
import { ROL_NOMI } from "@/constants/roles";
import { useAuth } from "@/contexts/AuthContext";
import { api, xatoMatni } from "@/lib/api";
import { sana } from "@/lib/format";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Foydalanuvchi, Rol } from "@/types/auth";

interface FoydalanuvchilarRoyxati {
  items: Foydalanuvchi[];
  total: number;
  skip: number;
  limit: number;
}

/** Kitobxonlar ro'yxati (Admin/Librarian) — qidiruv, rol va faollik boshqaruvi. */
export function Users() {
  const { user: joriy } = useAuth();
  const [skip, setSkip] = useState(0);
  const [soz, setSoz] = useState("");
  const [qidiruv, setQidiruv] = useState("");
  const [jarayon, setJarayon] = useState<number | null>(null);
  const { xabar, korsatish } = useToast();
  const limit = 20;

  // Qidiruv matni 350ms kechikish bilan so'rovga uzatiladi (har harfda so'rov ketmasin).
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQidiruv(soz.trim());
      setSkip(0);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [soz]);

  const params = useMemo(
    () => ({ skip, limit, q: qidiruv || undefined }),
    [skip, limit, qidiruv],
  );
  const { data, yuklanmoqda, xato, qaytaYuklash, ozgartirish } =
    useApiData<FoydalanuvchilarRoyxati>("/borrows/users/all", params);

  const adminMi = joriy?.role === "admin";

  const ozgartir = async (
    foydalanuvchi: Foydalanuvchi,
    ozgarish: { role?: Rol; is_active?: boolean },
  ) => {
    setJarayon(foydalanuvchi.id);
    try {
      const javob = await api.patch<Foydalanuvchi>(
        `/borrows/users/${foydalanuvchi.id}`,
        ozgarish,
      );
      if (data) {
        ozgartirish({
          ...data,
          items: data.items.map((item) => (item.id === javob.id ? javob : item)),
        });
      }
      if (ozgarish.role) {
        korsatish(`@${foydalanuvchi.username} roli «${ROL_NOMI[ozgarish.role]}» ga o'zgardi.`);
      } else if (ozgarish.is_active === false) {
        korsatish(`@${foydalanuvchi.username} faolsizlantirildi.`);
      } else {
        korsatish(`@${foydalanuvchi.username} faollashtirildi.`);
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
        title="Kitobxonlar"
        description="Ro'yxatdan o'tgan foydalanuvchilar, ularning rollari va faollik holati."
        action={
          <Button variant="outline" onClick={qaytaYuklash} disabled={yuklanmoqda}>
            <RefreshCw className={cn("h-4 w-4", yuklanmoqda && "animate-spin")} />
            Yangilash
          </Button>
        }
      />

      <div className="glass mb-5 rounded-2xl p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={soz}
            onChange={(event) => setSoz(event.target.value)}
            placeholder="Ism, username yoki email bo'yicha qidiring…"
            className="h-11 w-full rounded-xl border border-slate-200/80 bg-white/70 pl-10 pr-10 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
          />
          {soz ? (
            <button
              type="button"
              onClick={() => setSoz("")}
              aria-label="Qidiruvni tozalash"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
          {yuklanmoqda ? "Qidirilmoqda…" : `${data?.total ?? 0} ta foydalanuvchi topildi`}
        </p>
      </div>

      {xato ? (
        <ErrorState xato={xato} onRetry={qaytaYuklash} />
      ) : yuklanmoqda && !data ? (
        <LoadingGrid count={6} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={<UsersIcon className="h-6 w-6" />}
          title="Foydalanuvchi topilmadi"
          description="Qidiruv so'zini o'zgartirib ko'ring."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((foydalanuvchi, index) => {
              const ozim = joriy?.id === foydalanuvchi.id;
              const band = jarayon === foydalanuvchi.id;
              return (
                <m.div
                  key={foydalanuvchi.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={safeTransition({ duration: 0.25, delay: Math.min(index * 0.03, 0.3) })}
                  className={cn(
                    "glass flex flex-col rounded-2xl p-5",
                    !foydalanuvchi.is_active && "opacity-70",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500/15 to-accent-500/15 text-sm font-semibold text-brand-700 dark:text-brand-300">
                      {foydalanuvchi.full_name || foydalanuvchi.username
                        ? (foydalanuvchi.full_name || foydalanuvchi.username)
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((qism) => qism[0]?.toUpperCase() ?? "")
                            .join("")
                        : "?"}
                    </span>
                    <div className="min-w-0">
                      <h4 className="truncate font-semibold text-slate-900 dark:text-white">
                        {foydalanuvchi.full_name || foydalanuvchi.username}
                        {ozim ? (
                          <span className="ml-1.5 text-xs font-normal text-slate-400">(siz)</span>
                        ) : null}
                      </h4>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        @{foydalanuvchi.username}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-900/[0.06] pt-3 text-xs dark:border-white/[0.08]">
                    <span className="flex items-center gap-1.5">
                      <span className="rounded-full bg-brand-500/10 px-2.5 py-1 font-medium text-brand-700 ring-1 ring-inset ring-brand-500/20 dark:text-brand-300">
                        {ROL_NOMI[foydalanuvchi.role] ?? foydalanuvchi.role}
                      </span>
                      {!foydalanuvchi.is_active ? (
                        <span className="rounded-full bg-rose-500/10 px-2.5 py-1 font-medium text-rose-700 ring-1 ring-inset ring-rose-500/20 dark:text-rose-300">
                          Faolsiz
                        </span>
                      ) : null}
                    </span>
                    <span className="text-slate-400">{sana(foydalanuvchi.created_at)}</span>
                  </div>

                  {adminMi ? (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {foydalanuvchi.role === "user" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={band}
                          onClick={() => void ozgartir(foydalanuvchi, { role: "librarian" })}
                          title="Kutubxonachi qilib tayinlash"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Kutubxonachi
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={band || ozim}
                          onClick={() => void ozgartir(foydalanuvchi, { role: "user" })}
                          title="Oddiy foydalanuvchi qilish"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          Kitobxon
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={band || ozim}
                        onClick={() =>
                          void ozgartir(foydalanuvchi, { is_active: !foydalanuvchi.is_active })
                        }
                        className={cn(
                          foydalanuvchi.is_active
                            ? "text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                            : "text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400",
                        )}
                      >
                        <UserX className="h-3.5 w-3.5" />
                        {foydalanuvchi.is_active ? "Faolsizlantirish" : "Faollashtirish"}
                      </Button>
                    </div>
                  ) : null}
                </m.div>
              );
            })}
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
