import { menyuTopish } from "@/constants/menu";
import { useRouter } from "@/hooks/useRouter";

/**
 * Path bo'yicha sahifani tanlaydi. Panellar qurilgani sari shu yerga qo'shiladi.
 * Hozircha hamma sahifa "tez orada" ko'rinishida.
 */
export function RouteView() {
  const { path } = useRouter();
  const item = menyuTopish(path);

  return <TezOrada nom={item?.label ?? "Sahifa topilmadi"} />;
}

function TezOrada({ nom }: { nom: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
      <h2 className="mt-6 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
        {nom}
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Tez orada</p>
    </div>
  );
}
