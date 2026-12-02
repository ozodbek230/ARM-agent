import type { KitobHolati } from "@/types/book";

/** Kiosk holat nishonlari — Aurora uslubidagi yorqin "pill" ko'rinish. */
export const HOLAT_USLUBI: Record<
  KitobHolati,
  { label: string; chip: string; dot: string }
> = {
  available: {
    label: "Mavjud",
    chip: "border-emerald-400/30 bg-emerald-400/15 text-emerald-300",
    dot: "bg-emerald-400",
  },
  borrowed: {
    label: "Ijarada",
    chip: "border-amber-400/30 bg-amber-400/15 text-amber-300",
    dot: "bg-amber-400",
  },
  reserved: {
    label: "Band",
    chip: "border-slate-400/25 bg-slate-400/10 text-slate-300",
    dot: "bg-slate-400",
  },
};

/** Muqova gradientlari — har kitob nomiga qarab barqaror tanlanadi. */
const MUQOVA_PALITRASI = [
  "from-cyan-400 via-blue-500 to-indigo-600",
  "from-violet-400 via-purple-500 to-fuchsia-600",
  "from-rose-400 via-pink-500 to-red-500",
  "from-amber-300 via-orange-500 to-rose-500",
  "from-emerald-400 via-teal-500 to-cyan-600",
  "from-sky-400 via-blue-500 to-violet-600",
  "from-lime-400 via-emerald-500 to-teal-600",
  "from-indigo-400 via-blue-600 to-slate-800",
];

function nomHash(nom: string): number {
  let hash = 0;
  for (let i = 0; i < nom.length; i += 1) {
    hash = (hash * 31 + nom.charCodeAt(i)) % 100000;
  }
  return hash;
}

/** Kitob nomidan barqaror gradient klassi. */
export function muqovaGradient(nom: string): string {
  return MUQOVA_PALITRASI[nomHash(nom) % MUQOVA_PALITRASI.length];
}

/** Kitob nomidan muqovadagi 2 ta bosh harf. */
export function boshHarflar(nom: string): string {
  const sozlar = nom.trim().split(/\s+/).filter(Boolean);
  if (sozlar.length === 0) return "?";
  if (sozlar.length === 1) return sozlar[0].slice(0, 2).toUpperCase();
  return (sozlar[0][0] + sozlar[1][0]).toUpperCase();
}

const HAFTA_KUNLARI = [
  "Yakshanba",
  "Dushanba",
  "Seshanba",
  "Chorshanba",
  "Payshanba",
  "Juma",
  "Shanba",
];

const OYLAR = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];

/** Kiosk sarlavhasidagi vaqt va sana. */
export function vaqtSana(hz: Date): { vaqt: string; sana: string; kun: string } {
  const vaqt = `${String(hz.getHours()).padStart(2, "0")}:${String(hz.getMinutes()).padStart(2, "0")}`;
  const sana = `${hz.getDate()}-${OYLAR[hz.getMonth()]}, ${hz.getFullYear()}`;
  return { vaqt, sana, kun: HAFTA_KUNLARI[hz.getDay()] };
}
