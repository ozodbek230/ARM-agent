import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { ACCENTS, DEFAULT_ACCENT, type AccentTheme, type ThemeMode } from "@/constants/themes";

interface ThemeContextValue {
  theme: ThemeMode;
  accent: AccentTheme;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  setAccent: (accent: AccentTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const THEME_KEY = "arm_theme";
const ACCENT_KEY = "arm_accent";

function isAccent(value: string | null): value is AccentTheme {
  return ACCENTS.some((item) => item.id === value);
}

function detectInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  const stored = window.localStorage.getItem(THEME_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function detectInitialAccent(): AccentTheme {
  if (typeof window === "undefined") return DEFAULT_ACCENT;
  const stored = window.localStorage.getItem(ACCENT_KEY);
  return isAccent(stored) ? stored : DEFAULT_ACCENT;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(detectInitialTheme);
  const [accent, setAccentState] = useState<AccentTheme>(detectInitialAccent);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    window.localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    window.localStorage.setItem(ACCENT_KEY, accent);
  }, [accent]);

  const setTheme = useCallback((next: ThemeMode) => setThemeState(next), []);
  const setAccent = useCallback((next: AccentTheme) => setAccentState(next), []);
  const toggleTheme = useCallback(
    () => setThemeState((current) => (current === "dark" ? "light" : "dark")),
    [],
  );

  const value = useMemo(
    () => ({
      theme,
      accent,
      isDark: theme === "dark",
      toggleTheme,
      setTheme,
      setAccent,
    }),
    [theme, accent, toggleTheme, setTheme, setAccent],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme faqat ThemeProvider ichida ishlatiladi");
  return context;
}
