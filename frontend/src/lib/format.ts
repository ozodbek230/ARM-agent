/** Sana/vaqt va holat qiymatlarini UI uchun o'qiladigan ko'rinishga keltirish. */

const SANA_OPTIONS: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "short",
  year: "numeric",
};

const VAQT_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
};

export function sana(qiymat: string | null | undefined): string {
  if (!qiymat) return "—";
  const obyekt = new Date(qiymat);
  if (Number.isNaN(obyekt.getTime())) return "—";
  return obyekt.toLocaleDateString("uz-UZ", SANA_OPTIONS);
}

export function sanaVaqt(qiymat: string | null | undefined): string {
  if (!qiymat) return "—";
  const obyekt = new Date(qiymat);
  if (Number.isNaN(obyekt.getTime())) return "—";
  return `${obyekt.toLocaleDateString("uz-UZ", SANA_OPTIONS)} · ${obyekt.toLocaleTimeString(
    "uz-UZ",
    VAQT_OPTIONS,
  )}`;
}

const HOLAT_LABEL: Record<string, string> = {
  available: "Mavjud",
  borrowed: "Ijarada",
  reserved: "Bron qilingan",
  waiting: "Navbatda",
  notified: "Navbat keldi",
  completed: "Yakunlangan",
  active: "Faol",
  returned: "Qaytarilgan",
  overdue: "Muddati o'tgan",
  cancelled: "Bekor qilingan",
  fulfilled: "Bajarilgan",
  pending: "Yangi",
};

export function holatMatni(qiymat: string): string {
  return HOLAT_LABEL[qiymat] ?? qiymat;
}

export type HolatTuri = "mavjud" | "ijarada" | "faol" | "xavf" | "neytral" | "yashil";

export function holatTuri(qiymat: string): HolatTuri {
  switch (qiymat) {
    case "available":
    case "completed":
      return "mavjud";
    case "borrowed":
    case "reserved":
    case "active":
    case "notified":
    case "pending":
      return "faol";
    case "waiting":
      return "ijarada";
    case "returned":
    case "cancelled":
      return "neytral";
    case "overdue":
      return "xavf";
    default:
      return "neytral";
  }
}
