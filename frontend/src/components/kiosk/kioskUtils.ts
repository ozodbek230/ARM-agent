import type { KitobHolati } from "@/types/book";

/** Holat ko'rinishlari — Apple uslubidagi nozik "pill" nishonlar. */
export const HOLAT_USLUBI: Record<
  KitobHolati,
  { label: string; chip: string; dot: string }
> = {
  available: {
    label: "Mavjud",
    chip: "border-emerald-200/70 bg-emerald-50/90 text-emerald-700",
    dot: "bg-emerald-500",
  },
  borrowed: {
    label: "Ijarada",
    chip: "border-amber-200/70 bg-amber-50/90 text-amber-700",
    dot: "bg-amber-500",
  },
  reserved: {
    label: "Band",
    chip: "border-slate-200/80 bg-slate-100/90 text-slate-600",
    dot: "bg-slate-400",
  },
};

/** Muqova uchun yumshoq gradient palitrasi — har kitob nomiga qarab barqaror tanlanadi. */
const MUQOVA_PALITRASI = [
  "from-[#0a84ff] via-[#3d9bff] to-[#63b3ff]",
  "from-[#5e5ce6] via-[#7b7bf0] to-[#a5a4ff]",
  "from-[#ff375f] via-[#ff6482] to-[#ff9aae]",
  "from-[#ff9f0a] via-[#ffb340] to-[#ffd08a]",
  "from-[#30d158] via-[#57dd78] to-[#8ce8a3]",
  "from-[#64d2ff] via-[#8adeff] to-[#b6ecff]",
  "from-[#bf5af2] via-[#cf7ef5] to-[#e2b0f9]",
  "from-[#1d1d1f] via-[#3a3a3c] to-[#5a5a5e]",
];

function nomHash(nom: string): number {
  let hash = 0;
  for (let i = 0; i < nom.length; i += 1) {
    hash = (hash * 31 + nom.charCodeAt(i)) % 100000;
  }
  return hash;
}

/** Kitob nomidan barqaror gradient klassini qaytaradi. */
export function muqovaGradient(nom: string): string {
  return MUQOVA_PALITRASI[nomHash(nom) % MUQOVA_PALITRASI.length];
}

/** Kitob nomidan 2 ta bosh harf (muqovadagi belgi uchun). */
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

/** Kiosk sarlavhasidagi vaqt va sana matni. */
export function vaqtSana(hz: Date): { vaqt: string; sana: string; kun: string } {
  const vaqt = `${String(hz.getHours()).padStart(2, "0")}:${String(hz.getMinutes()).padStart(2, "0")}`;
  const sana = `${hz.getDate()}-${OYLAR[hz.getMonth()]}, ${hz.getFullYear()}`;
  return { vaqt, sana, kun: HAFTA_KUNLARI[hz.getDay()] };
}
