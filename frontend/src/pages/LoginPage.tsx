import { m } from "framer-motion";
import { AlertCircle, Eye, EyeOff, GraduationCap, Lock, MonitorPlay, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";

import { ThemeMenu } from "@/components/layout/ThemeMenu";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthContext";
import { navigate } from "@/hooks/useRouter";
import { xatoMatni } from "@/lib/api";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";

type Usul = "hemis" | "login";

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-white/70 bg-white/70 pl-10 pr-10 text-sm font-medium text-slate-900 outline-none backdrop-blur-md transition-colors placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/25 dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-500";

const TAB_ODDIY = "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white";

export function LoginPage() {
  const { login, hemisLogin } = useAuth();
  const [usul, setUsul] = useState<Usul>("hemis");
  const [login_, setLogin] = useState("");
  const [parol, setParol] = useState("");
  const [parolKorin, setParolKorin] = useState(false);
  const [xato, setXato] = useState<string | null>(null);
  const [yuklanmoqda, setYuklanmoqda] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setXato(null);

    const qiymat = login_.trim();
    if (qiymat.length < 3) {
      setXato("Login kamida 3 belgidan iborat bo'lishi kerak.");
      return;
    }
    if (parol.length < 6) {
      setXato("Parol kamida 6 belgidan iborat bo'lishi kerak.");
      return;
    }

    setYuklanmoqda(true);
    try {
      if (usul === "hemis") {
        await hemisLogin({ login: qiymat, password: parol });
      } else {
        await login({ username: qiymat, password: parol });
      }
      navigate("/", { replace: true });
    } catch (err) {
      setXato(xatoMatni(err));
    } finally {
      setYuklanmoqda(false);
    }
  };

  const almashish = (keyingi: Usul) => {
    setUsul(keyingi);
    setXato(null);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="absolute right-4 top-4">
        <ThemeMenu />
      </div>

      <m.div
        initial={{ opacity: 0, y: 22, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={safeTransition({ duration: 0.55, ease: [0.22, 1, 0.36, 1] })}
        className="w-full max-w-sm"
      >
        <form onSubmit={submit} className="glass space-y-4 rounded-3xl p-5 sm:p-6">
          <div
            role="tablist"
            className="grid grid-cols-2 gap-1 rounded-xl border border-white/60 bg-white/45 p-1 backdrop-blur-md dark:border-white/10 dark:bg-white/5"
          >
            {[
              { id: "hemis" as const, nomi: "HEMIS bilan" },
              { id: "login" as const, nomi: "Login bilan" },
            ].map((item) => {
              const faol = usul === item.id;
              return (
                <button
                  key={item.id}
                  role="tab"
                  aria-selected={faol}
                  type="button"
                  onClick={() => almashish(item.id)}
                  className={cn(
                    "relative h-9 rounded-lg text-xs font-semibold transition-colors",
                    faol ? "text-white" : TAB_ODDIY,
                  )}
                >
                  {faol ? (
                    <m.span
                      layoutId="login-usul"
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-brand-600 to-accent-500 shadow-md shadow-brand-600/25"
                      transition={safeTransition({ type: "spring", stiffness: 480, damping: 34 })}
                    />
                  ) : null}
                  <span className="relative z-10">{item.nomi}</span>
                </button>
              );
            })}
          </div>

          {xato ? (
            <m.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="flex items-start gap-2 overflow-hidden rounded-xl border border-rose-300/60 bg-rose-500/10 px-3 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-400/25 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{xato}</span>
            </m.div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="login"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              {usul === "hemis" ? "HEMIS login" : "Username yoki email"}
            </label>
            <div className="relative">
              {usul === "hemis" ? (
                <GraduationCap className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              ) : (
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              )}
              <input
                id="login"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                value={login_}
                onChange={(event) => setLogin(event.target.value)}
                className={INPUT_CLASS}
                placeholder={usul === "hemis" ? "HEMIS loginingiz" : "admin"}
                autoFocus
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="parol"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Parol
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="parol"
                name="password"
                type={parolKorin ? "text" : "password"}
                autoComplete="current-password"
                value={parol}
                onChange={(event) => setParol(event.target.value)}
                className={INPUT_CLASS}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setParolKorin((value) => !value)}
                aria-label={parolKorin ? "Parolni yashirish" : "Parolni ko'rish"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-700 dark:hover:text-white"
              >
                {parolKorin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={yuklanmoqda}>
            {yuklanmoqda ? "Kirish..." : "Kirish"}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs leading-relaxed text-slate-400">
          Talabalar HEMIS logini bilan kiradi. Birinchi kirishda hisob avtomatik yaratiladi.
        </p>

        <button
          type="button"
          onClick={() => navigate("/kiosk")}
          className="mx-auto mt-5 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
        >
          <MonitorPlay className="h-3.5 w-3.5" />
          Kiosk rejimini ochish
        </button>
      </m.div>
    </div>
  );
}
