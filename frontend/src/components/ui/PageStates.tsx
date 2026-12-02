import { AlertCircle, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/Button";

/** Sahifa ichidagi katta sarlavha va qisqa tavsif. */
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          {title}
        </h2>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/** Ma'lumot yo'q holati. */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="glass flex flex-col items-center justify-center rounded-3xl px-6 py-14 text-center">
      {icon ? (
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-900/[0.04] text-slate-400 dark:bg-white/[0.06]">
          {icon}
        </span>
      ) : null}
      <p className="mt-4 text-base font-semibold text-slate-900 dark:text-white">{title}</p>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** Yuklanish skeletonlari. */
export function LoadingGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="glass animate-pulse rounded-2xl p-5">
          <div className="h-4 w-3/4 rounded bg-slate-200/70 dark:bg-white/10" />
          <div className="mt-3 h-3 w-1/2 rounded bg-slate-200/60 dark:bg-white/[0.07]" />
          <div className="mt-6 h-3 w-2/3 rounded bg-slate-200/50 dark:bg-white/[0.05]" />
        </div>
      ))}
    </div>
  );
}

/** API xatosi + qayta urinish tugmasi. */
export function ErrorState({ xato, onRetry }: { xato: string; onRetry?: () => void }) {
  return (
    <div className="glass flex flex-col items-center justify-center rounded-3xl px-6 py-14 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-rose-500/10 text-rose-500">
        <AlertCircle className="h-6 w-6" />
      </span>
      <p className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
        Ma'lumotlarni yuklab bo'lmadi
      </p>
      <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">{xato}</p>
      {onRetry ? (
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" />
          Qayta urinish
        </Button>
      ) : null}
    </div>
  );
}
