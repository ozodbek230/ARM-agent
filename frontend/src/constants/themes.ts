export type ThemeMode = "light" | "dark";

export type AccentTheme = "blue" | "violet" | "emerald" | "amber" | "rose" | "cyan";

export interface AccentOption {
  id: AccentTheme;
  label: string;
  swatch: string;
  /** gradient ko'rinishi uchun ikkinchi rang */
  swatch2: string;
}

export const ACCENTS: AccentOption[] = [
  { id: "blue", label: "Okean", swatch: "#2563eb", swatch2: "#06b6d4" },
  { id: "violet", label: "Binafsha", swatch: "#7c3aed", swatch2: "#ec4899" },
  { id: "emerald", label: "Zumrad", swatch: "#10b981", swatch2: "#0891b2" },
  { id: "amber", label: "Quyosh", swatch: "#f59e0b", swatch2: "#ea580c" },
  { id: "rose", label: "Atirgul", swatch: "#e11d48", swatch2: "#a855f7" },
  { id: "cyan", label: "Dengiz", swatch: "#06b6d4", swatch2: "#3b82f6" },
];

export const THEME_MODES: Array<{ id: ThemeMode; label: string }> = [
  { id: "light", label: "Yorug'" },
  { id: "dark", label: "Qorong'i" },
];

export const DEFAULT_ACCENT: AccentTheme = "blue";
