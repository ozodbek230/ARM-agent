import { Delete, Space, X } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

const HARFLAR = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l", "ʻ"],
  ["z", "x", "c", "v", "b", "n", "m", "oʻ", "gʻ", "."],
];

const RAQAMLAR = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["-", "/", ":", "(", ")", "«", "»", "?", "!", "'"],
  ["@", "#", "+", "=", "_", "*", "&", "%", ",", " "],
];

interface KioskKeyboardProps {
  onKey: (belgi: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onClose: () => void;
  onEnter?: () => void;
}

/** Sensorli kiosk uchun katta, qulay ekran klaviaturasi. */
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
            {qator.map((belgi) => (
              <button
                key={`${index}-${belgi}`}
                type="button"
                onClick={() => onKey(belgi)}
                aria-label={belgi.trim() || "Bo'sh joy"}
                className={cn(
                  "kiosk-key flex h-14 min-w-0 flex-1 items-center justify-center rounded-xl",
                  "text-lg font-semibold sm:h-16 sm:text-xl",
                  "max-w-[84px] sm:max-w-[96px]",
                )}
              >
                {belgi}
              </button>
            ))}
          </div>
        ))}

        <div className="flex justify-center gap-1.5 pt-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setRaqamlar((value) => !value)}
            aria-label={raqamlar ? "Harflarga o'tish" : "Raqamlarga o'tish"}
            className={cn(
              "kiosk-key flex h-14 w-20 items-center justify-center rounded-xl text-base font-bold sm:h-16 sm:w-28",
              raqamlar ? "text-cyan-300" : "text-white",
            )}
          >
            {raqamlar ? "ABC" : "123"}
          </button>

          <button
            type="button"
            onClick={() => onKey(" ")}
            aria-label="Bo'sh joy"
            className="kiosk-key flex h-14 flex-1 items-center justify-center gap-2 rounded-xl text-base font-medium text-white sm:h-16"
          >
            <Space className="h-5 w-5" />
            <span className="hidden sm:inline">Bo'sh joy</span>
          </button>

          <button
            type="button"
            onClick={onBackspace}
            aria-label="O'chirish"
            className="kiosk-key flex h-14 w-20 items-center justify-center rounded-xl text-white sm:h-16 sm:w-24"
          >
            <Delete className="h-6 w-6" />
          </button>
        </div>

        <div className="flex justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={onClear}
            aria-label="Tozalash"
            className="kiosk-key flex h-12 w-32 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-slate-300 sm:w-40"
          >
            <X className="h-4 w-4" />
            Tozalash
          </button>
          <button
            type="button"
            onClick={onEnter ?? onClose}
            aria-label="Qidirish"
            className="kiosk-action flex h-12 w-44 items-center justify-center rounded-xl text-base font-bold sm:w-56"
          >
            Qidirish
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Klaviaturani yopish"
            className="kiosk-key flex h-12 w-28 items-center justify-center rounded-xl text-sm font-semibold text-slate-300 sm:w-32"
          >
            Yopish
          </button>
        </div>
      </div>
    </div>
  );
}
