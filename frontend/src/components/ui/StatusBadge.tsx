import { cn } from "@/lib/utils";
import { holatMatni, holatTuri, type HolatTuri } from "@/lib/format";

const SINFLAR: Record<HolatTuri, string> = {
  mavjud: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300",
  ijarada: "bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-300",
  faol: "bg-brand-500/10 text-brand-700 ring-brand-500/20 dark:text-brand-300",
  xavf: "bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:text-rose-300",
  neytral: "bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:text-slate-300",
  yashil: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300",
};

export function StatusBadge({ holat }: { holat: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset",
        SINFLAR[holatTuri(holat)],
      )}
    >
      {holatMatni(holat)}
    </span>
  );
}
