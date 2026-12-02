import { m } from "framer-motion";
import { Library, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorState, LoadingGrid, PageHeader } from "@/components/ui/PageStates";
import { Toast } from "@/components/ui/Toast";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { api, xatoMatni } from "@/lib/api";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Kitob, KitobHolati } from "@/types/book";

interface KitobRoyxati {
  items: Kitob[];
  total: number;
  skip: number;
  limit: number;
}

interface KitobForma {
  title: string;
  author: string;
  genre: string;
  year: string;
  shelf_location: string;
  status: KitobHolati;
  description: string;
}

const BOSH_FORMA: KitobForma = {
  title: "",
  author: "",
  genre: "",
  year: "2024",
  shelf_location: "",
  status: "available",
  description: "",
};

/** Kitob boshqaruvi — qo'shish, tahrirlash, o'chirish (Admin/Librarian). */
export function BookManagement() {
  const { user } = useAuth();
  const [kitoblar, setKitoblar] = useState<Kitob[]>([]);
  const [total, setTotal] = useState(0);
  const [skip, setSkip] = useState(0);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [xato, setXato] = useState<string | null>(null);
  const [forma, setForma] = useState<KitobForma | null>(null);
  const [tahrirlanayotgan, setTahrirlanayotgan] = useState<Kitob | null>(null);
  const [saqlanmoqda, setSaqlanmoqda] = useState(false);
  const { xabar: bildirishnoma, korsatish: xabar } = useToast();
  const limit = 20;

  const yuklash = useCallback(async () => {
    setYuklanmoqda(true);
    setXato(null);
    try {
      const javob = await api.get<KitobRoyxati>("/books", { params: { skip, limit } });
      setKitoblar(javob.items);
      setTotal(javob.total);
    } catch (error: unknown) {
      setXato(xatoMatni(error));
    } finally {
      setYuklanmoqda(false);
    }
  }, [skip, limit]);

  useEffect(() => {
    void yuklash();
  }, [yuklash]);

  const ochishForma = (kitob?: Kitob) => {
    setTahrirlanayotgan(kitob ?? null);
    setForma(
      kitob
        ? {
            title: kitob.title,
            author: kitob.author,
            genre: kitob.genre,
            year: String(kitob.year),
            shelf_location: kitob.shelf_location,
            status: kitob.status,
            description: kitob.description ?? "",
          }
        : { ...BOSH_FORMA },
    );
  };

  const saqlash = async () => {
    if (!forma) return;
    if (!forma.title.trim() || !forma.author.trim() || !forma.genre.trim() || !forma.shelf_location.trim()) {
      xabar("Nom, muallif, janr va javon manzili to'ldirilishi shart.");
      return;
    }

    const payload = {
      title: forma.title.trim(),
      author: forma.author.trim(),
      genre: forma.genre.trim(),
      year: Number(forma.year) || 2024,
      shelf_location: forma.shelf_location.trim(),
      status: forma.status,
      description: forma.description.trim() || null,
    };

    setSaqlanmoqda(true);
    try {
      if (tahrirlanayotgan) {
        await api.put(`/books/${tahrirlanayotgan.id}`, payload);
        xabar("Kitob ma'lumotlari yangilandi.");
      } else {
        await api.post("/books", payload);
        xabar("Yangi kitob qo'shildi.");
      }
      setForma(null);
      setTahrirlanayotgan(null);
      void yuklash();
    } catch (error: unknown) {
      xabar(xatoMatni(error));
    } finally {
      setSaqlanmoqda(false);
    }
  };

  const ochirish = async (kitob: Kitob) => {
    if (!window.confirm(`«${kitob.title}» kitobini o'chirishni tasdiqlaysizmi?`)) return;
    try {
      await api.del(`/books/${kitob.id}`);
      xabar("Kitob o'chirildi.");
      void yuklash();
    } catch (error: unknown) {
      xabar(xatoMatni(error));
    }
  };

  return (
    <div>
      <PageHeader
        title="Kitob boshqaruvi"
        description="Katalogga kitob qo'shish, ma'lumotlarini tahrirlash va o'chirish."
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => void yuklash()} disabled={yuklanmoqda}>
              <RefreshCw className={cn("h-4 w-4", yuklanmoqda && "animate-spin")} />
              Yangilash
            </Button>
            <Button onClick={() => ochishForma()}>
              <Plus className="h-4 w-4" />
              Kitob qo'shish
            </Button>
          </div>
        }
      />

      {xato ? (
        <ErrorState xato={xato} onRetry={() => void yuklash()} />
      ) : yuklanmoqda && kitoblar.length === 0 ? (
        <LoadingGrid count={6} />
      ) : kitoblar.length === 0 ? (
        <EmptyState
          icon={<Library className="h-6 w-6" />}
          title="Kitob yo'q"
          description="Birinchi kitobni qo'shish uchun yuqoridagi tugmadan foydalaning."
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
                    <th className="px-5 py-3 font-medium">Janr / Yil</th>
                    <th className="px-5 py-3 font-medium">Javon</th>
                    <th className="px-5 py-3 font-medium">Holat</th>
                    <th className="px-5 py-3 text-right font-medium">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.06]">
                  {kitoblar.map((kitob, index) => (
                    <m.tr
                      key={kitob.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={safeTransition({ duration: 0.2, delay: Math.min(index * 0.02, 0.3) })}
                    >
                      <td className="px-5 py-3.5 text-slate-400">{kitob.id}</td>
                      <td className="px-5 py-3.5">
                        <span className="block max-w-[260px] truncate font-medium text-slate-800 dark:text-slate-100">
                          {kitob.title}
                        </span>
                        <span className="block max-w-[260px] truncate text-xs text-slate-500">
                          {kitob.author}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-500 dark:text-slate-400">
                        {kitob.genre} · {kitob.year}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-500 dark:text-slate-400">
                        {kitob.shelf_location}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge holat={kitob.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Tahrirlash"
                            onClick={() => ochishForma(kitob)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {user?.role === "admin" ? (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label="O'chirish"
                              className="text-rose-500 hover:bg-rose-500/10"
                              onClick={() => void ochirish(kitob)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </m.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-slate-500 dark:text-slate-400">Jami: {total} ta kitob</span>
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
                disabled={skip + limit >= total}
                onClick={() => setSkip((value) => value + limit)}
              >
                Keyingi
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Qo'shish/tahrirlash modali */}
      {forma ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 backdrop-blur-sm sm:items-center sm:p-6">
          <div className="absolute inset-0" onClick={() => setForma(null)} />
          <m.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={safeTransition({ duration: 0.24 })}
            className="glass relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-6 sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                {tahrirlanayotgan ? "Kitobni tahrirlash" : "Yangi kitob qo'shish"}
              </h3>
              <button
                type="button"
                onClick={() => setForma(null)}
                aria-label="Yopish"
                className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              className="mt-5 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void saqlash();
              }}
            >
              <Maydon label="Kitob nomi" value={forma.title} onChange={(v) => setForma({ ...forma, title: v })} required />
              <Maydon label="Muallif" value={forma.author} onChange={(v) => setForma({ ...forma, author: v })} required />
              <div className="grid grid-cols-2 gap-4">
                <Maydon label="Janr" value={forma.genre} onChange={(v) => setForma({ ...forma, genre: v })} required />
                <Maydon label="Nashr yili" value={forma.year} onChange={(v) => setForma({ ...forma, year: v })} type="number" />
              </div>
              <Maydon
                label="Javon manzili"
                value={forma.shelf_location}
                onChange={(v) => setForma({ ...forma, shelf_location: v })}
                placeholder="masalan: 2-qavat, A-3 javon"
                required
              />
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Holat
                </label>
                <select
                  value={forma.status}
                  onChange={(event) =>
                    setForma({ ...forma, status: event.target.value as KitobHolati })
                  }
                  className="h-11 w-full rounded-xl border border-slate-200/80 bg-white/70 px-3 text-sm text-slate-900 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
                >
                  <option value="available">Mavjud</option>
                  <option value="borrowed">Ijarada</option>
                  <option value="reserved">Bron qilingan</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Tavsif
                </label>
                <textarea
                  value={forma.description}
                  onChange={(event) => setForma({ ...forma, description: event.target.value })}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setForma(null)}>
                  Bekor qilish
                </Button>
                <Button type="submit" disabled={saqlanmoqda}>
                  {saqlanmoqda ? "Saqlanmoqda…" : tahrirlanayotgan ? "Saqlash" : "Qo'shish"}
                </Button>
              </div>
            </form>
          </m.div>
        </div>
      ) : null}

      <Toast xabar={bildirishnoma} />
    </div>
  );
}

function Maydon({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
        {label}
      </label>
      <input
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-xl border border-slate-200/80 bg-white/70 px-3 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
      />
    </div>
  );
}
