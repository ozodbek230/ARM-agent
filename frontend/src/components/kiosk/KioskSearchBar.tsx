import { m } from "framer-motion";
import { Search } from "lucide-react";
import { type FormEvent } from "react";

import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface KioskSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onOpenKeyboard: () => void;
  placeholder?: string;
}

/**
 * Apple uslubidagi katta qidiruv maydoni.
 * Sensorli kioskda jismoniy klaviatura yo'q — maydonga tegish ekran klaviaturasini ochadi.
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
      className="kiosk-search flex items-center rounded-2xl px-5"
      role="search"
    >
      <Search className="h-5 w-5 shrink-0 text-slate-400" strokeWidth={2.2} />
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
        className="h-14 w-full min-w-0 cursor-pointer bg-transparent px-3.5 text-lg font-medium text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 sm:h-16 sm:text-xl"
      />
      <button
        type="submit"
        aria-label="Qidirish"
        className={cn(
          "kiosk-action flex h-10 shrink-0 items-center gap-1.5 rounded-full px-5 text-sm font-semibold",
          "sm:h-11 sm:px-6",
          value.trim().length === 0 && "pointer-events-none opacity-40",
        )}
      >
        Qidirish
      </button>
    </m.form>
  );
}
