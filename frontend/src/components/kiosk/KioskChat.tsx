import { m } from "framer-motion";
import { BookOpen, Bot, ChevronRight, RotateCcw, Send, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import { api, xatoMatni } from "@/lib/api";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { ChatJavobi, FAQElementi, FAQJavobi } from "@/types/arm";
import type { Kitob } from "@/types/book";

interface Xabar {
  role: "assistant" | "user";
  text: string;
  books?: Kitob[];
  actions?: string[];
  tezSavol?: boolean;
}

const XUSH_KELIBSIZ: Xabar = {
  role: "assistant",
  text: "Assalomu alaykum! Men ARM yordamchisiman. Kitoblar, ijaralar yoki kutubxona tartibi haqida savol bering — bazadagi real ma'lumotlar asosida javob beraman.",
};

const TEZ_SAVOLLAR = [
  "Qanday kitob olish mumkin?",
  "Ish vaqti qanday?",
  "Kitobni qancha vaqt ushlab turish mumkin?",
];

interface KioskChatProps {
  ochilgan: boolean;
  onClose: () => void;
  onKitobTanla?: (kitob: Kitob) => void;
}

/** Kiosk ichidagi AI yordamchi suhbat paneli. */
export function KioskChat({ ochilgan, onClose, onKitobTanla }: KioskChatProps) {
  const [xabarlar, setXabarlar] = useState<Xabar[]>([XUSH_KELIBSIZ]);
  const [matn, setMatn] = useState("");
  const [yuborilmoqda, setYuborilmoqda] = useState(false);
  const [faq, setFaq] = useState<FAQElementi[]>([]);
  const sessiyaRef = useRef<string | null>(null);
  const oxirgiRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .get<FAQJavobi>("/agent/faq", { skipAuth: true })
      .then((javob) => setFaq(javob.items.slice(0, 4)))
      .catch(() => setFaq([]));
  }, []);

  useEffect(() => {
    oxirgiRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [xabarlar, yuborilmoqda]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && ochilgan) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ochilgan, onClose]);

  const yuborish = useCallback(
    async (savol?: string) => {
      const qiymat = (savol ?? matn).trim();
      if (!qiymat || yuborilmoqda) return;

      setXabarlar((oldingi) => [
        ...oldingi,
        { role: "user", text: qiymat, tezSavol: Boolean(savol) },
      ]);
      setMatn("");
      setYuborilmoqda(true);

      try {
        const javob = await api.post<ChatJavobi>("/agent/chat", {
          message: qiymat,
          session_id: sessiyaRef.current,
        });
        sessiyaRef.current = javob.session_id;
        setXabarlar((oldingi) => [
          ...oldingi,
          {
            role: "assistant",
            text: javob.response_text,
            books: javob.recommended_books,
            actions: javob.suggested_actions,
          },
        ]);
      } catch (error: unknown) {
        setXabarlar((oldingi) => [
          ...oldingi,
          { role: "assistant", text: `Kechirasiz, xatolik yuz berdi: ${xatoMatni(error)}` },
        ]);
      } finally {
        setYuborilmoqda(false);
      }
    },
    [matn, yuborilmoqda],
  );

  const yangiSuhbat = () => {
    const eski = sessiyaRef.current;
    if (eski) void api.del(`/agent/session/${encodeURIComponent(eski)}`).catch(() => {});
    sessiyaRef.current = null;
    setXabarlar([XUSH_KELIBSIZ]);
    setMatn("");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void yuborish();
  };

  if (!ochilgan) return null;

  const savollar = TEZ_SAVOLLAR.map((s) => s).concat(faq.map((f) => f.question)).slice(0, 5);

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={safeTransition({ duration: 0.25 })}
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6"
    >
      <button
        type="button"
        aria-label="Yopish"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-md"
      />

      <m.div
        initial={{ opacity: 0, scale: 0.96, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 12 }}
        transition={safeTransition({ duration: 0.38, ease: [0.22, 1, 0.36, 1] })}
        className="kiosk-card relative z-10 flex h-[min(88vh,820px)] w-full max-w-3xl flex-col overflow-hidden rounded-[32px]"
      >
        {/* Sarlavha */}
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4 sm:px-7">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 text-white shadow-lg shadow-blue-500/30">
            <Bot className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold tracking-tight text-white">AI yordamchi</h2>
            <p className="text-xs text-slate-400">Kutubxona haqida savol bering</p>
          </div>
          <button
            type="button"
            onClick={yangiSuhbat}
            aria-label="Yangi suhbat"
            title="Yangi suhbat"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-slate-300 transition-colors hover:bg-white/20 hover:text-white"
          >
            <RotateCcw className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-slate-300 transition-colors hover:bg-white/20 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Xabarlar */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-7">
          {xabarlar.map((xabar, index) => (
            <m.div
              key={index}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={safeTransition({ duration: 0.25 })}
              className={cn("flex", xabar.role === "user" ? "justify-end" : "justify-start")}
            >
              <div
                className={cn(
                  "max-w-[86%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                  xabar.role === "user"
                    ? "rounded-br-md bg-gradient-to-br from-blue-500 to-violet-600 font-medium text-white"
                    : "rounded-bl-md border border-white/10 bg-white/[0.07] text-slate-200",
                )}
              >
                {xabar.tezSavol ? (
                  <span className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-blue-300">
                    <Sparkles className="h-3 w-3" /> Tez savol
                  </span>
                ) : null}
                <p className="whitespace-pre-wrap">{xabar.text}</p>

                {xabar.books && xabar.books.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {xabar.books.slice(0, 3).map((kitob) => (
                      <button
                        key={kitob.id}
                        type="button"
                        onClick={() => onKitobTanla?.(kitob)}
                        className="flex w-full items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-left transition-colors hover:border-white/25 hover:bg-black/30"
                      >
                        <BookOpen className="h-4 w-4 shrink-0 text-cyan-300" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold text-white">
                            {kitob.title}
                          </span>
                          <span className="block truncate text-[11px] text-slate-400">
                            {kitob.author}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                      </button>
                    ))}
                  </div>
                ) : null}

                {xabar.actions && xabar.actions.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {xabar.actions.slice(0, 3).map((amal, i) => (
                      <span
                        key={i}
                        className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-300"
                      >
                        {amal}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </m.div>
          ))}

          {yuborilmoqda ? (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.07] px-4 py-3">
                <span className="flex gap-1">
                  <span className="kiosk-breath h-2 w-2 rounded-full bg-cyan-300" />
                  <span className="kiosk-breath h-2 w-2 rounded-full bg-violet-300 [animation-delay:0.2s]" />
                  <span className="kiosk-breath h-2 w-2 rounded-full bg-pink-300 [animation-delay:0.4s]" />
                </span>
              </div>
            </div>
          ) : null}
          <div ref={oxirgiRef} />
        </div>

        {/* Tez savollar */}
        {xabarlar.length <= 1 ? (
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 pb-3 sm:px-7">
            {savollar.map((savol) => (
              <button
                key={savol}
                type="button"
                onClick={() => void yuborish(savol)}
                className="kiosk-chip shrink-0 rounded-full px-4 py-2.5 text-xs font-semibold"
              >
                {savol}
              </button>
            ))}
          </div>
        ) : null}

        {/* Kiritish maydoni */}
        <form
          onSubmit={submit}
          className="flex items-center gap-2 border-t border-white/10 px-5 py-4 sm:px-7"
        >
          <input
            type="text"
            value={matn}
            onChange={(event) => setMatn(event.target.value)}
            placeholder="Savolingizni yozing…"
            aria-label="Savol"
            className="h-13 min-w-0 flex-1 rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-slate-500 focus:border-cyan-400/50 focus:bg-white/10"
          />
          <button
            type="submit"
            disabled={!matn.trim() || yuborilmoqda}
            aria-label="Yuborish"
            className="kiosk-action flex h-12 w-14 items-center justify-center rounded-2xl sm:w-16"
          >
            <Send className="h-5 w-5" />
          </button>
        </form>
      </m.div>
    </m.div>
  );
}
