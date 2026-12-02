import { m } from "framer-motion";
import {
  Bot,
  ChevronRight,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { ErrorState, PageHeader } from "@/components/ui/PageStates";
import { useAuth } from "@/contexts/AuthContext";
import { api, xatoMatni } from "@/lib/api";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { ChatJavobi, ChatXabari, FAQElementi, FAQJavobi } from "@/types/arm";

const XUSH_KELIBSIZ: ChatXabari = {
  role: "assistant",
  text: "Assalomu alaykum! Men Axborot Resurs Markazi yordamchisiman. Kitoblar, ijaralar, bronlar va kutubxona tartibi haqida savol bering — bazadagi real ma'lumotlar asosida javob beraman.",
};

/** AI yordamchi: backend agenti bilan suhbat, FAQ va tavsiya etilgan kitoblar. */
export function AiAssistant() {
  const { user } = useAuth();
  const [xabarlar, setXabarlar] = useState<ChatXabari[]>([XUSH_KELIBSIZ]);
  const [matn, setMatn] = useState("");
  const [yuborilmoqda, setYuborilmoqda] = useState(false);
  const [faq, setFaq] = useState<FAQElementi[]>([]);
  const [faqXato, setFaqXato] = useState<string | null>(null);
  const sessiyaRef = useRef<string | null>(null);
  const oxirgiXabarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .get<FAQJavobi>("/agent/faq")
      .then((javob) => setFaq(javob.items))
      .catch((error: unknown) => setFaqXato(xatoMatni(error)));
  }, []);

  useEffect(() => {
    oxirgiXabarRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [xabarlar, yuborilmoqda]);

  const yuborish = useCallback(
    async (savol?: string) => {
      const xabarMatni = (savol ?? matn).trim();
      if (!xabarMatni || yuborilmoqda) return;

      setXabarlar((oldingi) => [...oldingi, { role: "user", text: xabarMatni }]);
      setMatn("");
      setYuborilmoqda(true);

      try {
        const javob = await api.post<ChatJavobi>("/agent/chat", {
          message: xabarMatni,
          session_id: sessiyaRef.current,
          full_name: user?.full_name ?? user?.username ?? undefined,
        });
        sessiyaRef.current = javob.session_id;
        setXabarlar((oldingi) => [
          ...oldingi,
          {
            role: "assistant",
            text: javob.response_text,
            books: javob.recommended_books,
            actions: javob.suggested_actions,
            intent: javob.intent,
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
    [matn, yuborilmoqda, user],
  );

  const yangiSuhbat = () => {
    const eski = sessiyaRef.current;
    if (eski) void api.del(`/agent/session/${encodeURIComponent(eski)}`).catch(() => {});
    sessiyaRef.current = null;
    setXabarlar([XUSH_KELIBSIZ]);
  };

  return (
    <div>
      <PageHeader
        title="AI yordamchi"
        description="Kutubxona haqidagi savollaringizga real ma'lumotlar asosida javob beradi."
        action={
          <Button variant="outline" onClick={yangiSuhbat}>
            <RotateCcw className="h-4 w-4" />
            Yangi suhbat
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        {/* Suhbat oynasi */}
        <div className="glass flex h-[min(72vh,680px)] flex-col overflow-hidden rounded-3xl">
          <div className="flex items-center gap-3 border-b border-slate-900/[0.06] px-5 py-4 dark:border-white/[0.08]">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 text-white">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">ARM yordamchisi</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Onlayn · bazaga ulangan</p>
            </div>
          </div>

          <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5">
            {xabarlar.map((xabar, index) => (
              <ChatBubble key={index} xabar={xabar} onSavol={yuborish} />
            ))}
            {yuborilmoqda ? (
              <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <span className="flex gap-1">
                  <span className="kiosk-breath h-1.5 w-1.5 rounded-full bg-brand-500" />
                  <span className="kiosk-breath h-1.5 w-1.5 rounded-full bg-brand-500 [animation-delay:150ms]" />
                  <span className="kiosk-breath h-1.5 w-1.5 rounded-full bg-brand-500 [animation-delay:300ms]" />
                </span>
                Yordamchi javob yozmoqda…
              </div>
            ) : null}
            <div ref={oxirgiXabarRef} />
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void yuborish();
            }}
            className="border-t border-slate-900/[0.06] p-4 dark:border-white/[0.08]"
          >
            <div className="flex items-end gap-2">
              <textarea
                value={matn}
                onChange={(event) => setMatn(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void yuborish();
                  }
                }}
                rows={1}
                maxLength={2000}
                placeholder="Savolingizni yozing…"
                className="max-h-32 min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200/80 bg-white/70 px-3.5 py-3 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
              <Button type="submit" size="icon" disabled={!matn.trim() || yuborilmoqda} aria-label="Yuborish">
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </div>

        {/* Tez-tez so'raladigan savollar */}
        <aside className="space-y-4">
          <div className="glass rounded-3xl p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Tez-tez so'raladi
              </h3>
            </div>
            {faqXato ? (
              <div className="mt-3">
                <ErrorState xato={faqXato} />
              </div>
            ) : faq.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Yuklanmoqda…</p>
            ) : (
              <div className="mt-3 space-y-2">
                {faq.slice(0, 6).map((elementi, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => void yuborish(elementi.question)}
                    className="flex w-full items-start gap-2 rounded-xl p-2.5 text-left text-xs leading-snug text-slate-600 transition-colors hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/[0.07]"
                  >
                    <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    {elementi.question}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function ChatBubble({
  xabar,
  onSavol,
}: {
  xabar: ChatXabari;
  onSavol: (savol: string) => void;
}) {
  const yordamchi = xabar.role === "assistant";
  return (
    <m.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={safeTransition({ duration: 0.2 })}
      className={cn("flex gap-2.5", !yordamchi && "flex-row-reverse")}
    >
      <span
        className={cn(
          "grid h-8 w-8 shrink-0 place-items-center rounded-xl",
          yordamchi
            ? "bg-gradient-to-br from-brand-500 to-accent-500 text-white"
            : "bg-slate-900/[0.06] text-slate-600 dark:bg-white/10 dark:text-slate-200",
        )}
      >
        {yordamchi ? <Bot className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
      </span>
      <div className={cn("max-w-[85%] sm:max-w-[75%]", !yordamchi && "text-right")}>
        <div
          className={cn(
            "inline-block rounded-2xl px-4 py-3 text-sm leading-relaxed",
            yordamchi
              ? "rounded-tl-sm bg-slate-900/[0.05] text-slate-800 dark:bg-white/[0.08] dark:text-slate-100"
              : "rounded-tr-sm bg-brand-600 text-white",
          )}
        >
          <p className="whitespace-pre-wrap">{xabar.text}</p>
        </div>

        {xabar.books && xabar.books.length > 0 ? (
          <div className="mt-2 space-y-1.5 text-left">
            {xabar.books.map((kitob) => (
              <div
                key={kitob.id}
                className="flex items-center gap-2 rounded-xl border border-slate-900/[0.06] bg-white/60 px-3 py-2 text-xs dark:border-white/[0.08] dark:bg-white/[0.04]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-slate-800 dark:text-slate-100">
                    {kitob.title}
                  </span>
                  <span className="block truncate text-slate-500 dark:text-slate-400">
                    {kitob.author} · {kitob.genre}
                  </span>
                </span>
                <span className="shrink-0 text-emerald-600 dark:text-emerald-400">
                  {kitob.status === "available" ? "Mavjud" : "Band"}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {xabar.actions && xabar.actions.length > 0 && yordamchi ? (
          <div className="mt-2 flex flex-wrap justify-start gap-1.5">
            {xabar.actions.map((harakat, index) => (
              <button
                key={index}
                type="button"
                onClick={() => onSavol(harakat)}
                className="inline-flex items-center gap-1 rounded-full bg-brand-500/10 px-3 py-1.5 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-500/20 dark:text-brand-300"
              >
                {harakat}
                <ChevronRight className="h-3 w-3" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </m.div>
  );
}
