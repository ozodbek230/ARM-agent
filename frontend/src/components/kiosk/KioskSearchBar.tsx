import { m } from "framer-motion";
import { Search } from "lucide-react";
import { type FormEvent } from "react";

import { safeTransition } from "@/lib/motion";

interface KioskSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onOpenKeyboard: () => void;
  placeholder?: string;
}

/**
 * Katta qidiruv maydoni — sensorli kiosk uchun.
 * Maydonga tegish ekran klaviaturasini ochadi.
 */
export function KioskSearchBar({
  value,
  onChange,
  onSubmit,
  onOpenKeyboard,
  placeholder = "Kitob nomi, muallif yoki janr bo'yicha qidiring",
}: KioskSearchBarProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <m.form
      onSubmit={submit}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={safeTransition({ duration: 0.5, ease: [0.22, 1, 0.36, 1] })}
      className="kiosk-search flex items-center rounded-3xl px-6"
      role="search"
    >
      <Search className="h-6 w-6 shrink-0 text-slate-400" strokeWidth={2.2} />
      <input
        type="text"
        inputMode="search"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onClick={onOpenKeyboard}
        onFocus={onOpenKeyboard}
        placeholder={placeholder}
        aria-label="Qidiruv"
        className="h-[72px] w-full min-w-0 cursor-pointer bg-transparent px-4 text-xl font-semibold text-white outline-none placeholder:font-medium placeholder:text-slate-500 sm:text-2xl"
      />
      <button
        type="submit"
        aria-label="Qidirish"
        className="kiosk-action flex h-12 shrink-0 items-center gap-2 rounded-2xl px-6 text-base font-bold sm:h-14 sm:px-8"
      >
        Qidirish
      </button>
    </m.form>
  );
}
