import { Delete, Space, X } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

const HARFLAR = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l", "ʻ"],
  ["z", "x", "c", "v", "b", "n", "m", ",", "."],
];

const RAQAMLAR = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["-", "/", ":", "(", ")", "«", "»", "?", "!", "'"],
];

interface KioskKeyboardProps {
  onKey: (belgi: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onClose: () => void;
  onEnter?: () => void;
}

/**
 * Ekran klaviaturasi — Apple iPad klaviaturasiga o'xshash yumshoq, katta tugmalar.
 * Sensorli kiosk ekranlarida jismoniy klaviatura bo'lmaganda ishlatiladi.
 */
export function KioskKeyboard({
  onKey,
  onBackspace,
  onClear,
  onClose,
  onEnter,
}: KioskKeyboardProps) {
  const [raqamlar, setRaqamlar] = useState(false);
  const qatorlar = raqamlar ? RAQAMLAR : HARFLAR;

  return (
    <div className="kiosk-keyboard-in select-none">
      <div className="kiosk-container space-y-2">
        {qatorlar.map((qator, index) => (
          <div key={index} className="flex justify-center gap-1.5 sm:gap-2">
            {index === 1 && !raqamlar && <span className="w-4 shrink-0 sm:w-6" />}
            {qator.map((belgi) => (
              <button
                key={belgi}
                type="button"
                onClick={() => onKey(belgi)}
                aria-label={belgi}
                className={cn(
                  "kiosk-key flex h-12 min-w-0 flex-1 items-center justify-center rounded-xl",
                  "text-base font-medium text-slate-800 sm:h-14 sm:text-lg",
                  "max-w-[64px] sm:max-w-[76px]",
                )}
              >
                {belgi}
              </button>
            ))}
            {index === 1 && !raqamlar && <span className="w-4 shrink-0 sm:w-6" />}
          </div>
        ))}

        <div className="flex justify-center gap-1.5 pt-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setRaqamlar((value) => !value)}
            aria-label={raqamlar ? "Harflarga o'tish" : "Raqamlarga o'tish"}
            className={cn(
              "kiosk-key flex h-12 w-16 items-center justify-center rounded-xl text-sm font-semibold sm:h-14 sm:w-24",
              raqamlar ? "text-brand-600" : "text-slate-700",
            )}
          >
            {raqamlar ? "ABC" : "123"}
          </button>

          <button
            type="button"
            onClick={() => onKey(" ")}
            aria-label="Bo'sh joy"
            className="kiosk-key flex h-12 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-medium text-slate-700 sm:h-14"
          >
            <Space className="h-4 w-4" />
            <span className="hidden sm:inline">Bo'sh joy</span>
          </button>

          <button
            type="button"
            onClick={onBackspace}
            aria-label="O'chirish"
            className="kiosk-key flex h-12 w-16 items-center justify-center rounded-xl text-slate-700 sm:h-14 sm:w-20"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        <div className="flex justify-center gap-1.5 pt-1 sm:gap-2">
          <button
            type="button"
            onClick={onClear}
            aria-label="Tozalash"
            className="kiosk-key flex h-11 w-32 items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-slate-600 sm:w-40"
          >
            <X className="h-4 w-4" />
            Tozalash
          </button>
          <button
            type="button"
            onClick={onEnter ?? onClose}
            aria-label="Qidirish"
            className="kiosk-action flex h-11 w-40 items-center justify-center rounded-xl text-sm font-semibold sm:w-56"
          >
            Qidirish
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Klaviaturani yopish"
            className="kiosk-key flex h-11 w-24 items-center justify-center rounded-xl text-sm font-medium text-slate-600 sm:w-28"
          >
            Yopish
          </button>
        </div>
      </div>
    </div>
  );
}
