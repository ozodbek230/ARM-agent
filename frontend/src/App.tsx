import { LazyMotion, MotionConfig, domMax } from "framer-motion";
import { useEffect } from "react";

import { AppBackground } from "@/components/layout/AppBackground";
import { AppShell } from "@/components/layout/AppShell";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { useRouter } from "@/hooks/useRouter";
import { KioskPage } from "@/pages/KioskPage";
import { LoginPage } from "@/pages/LoginPage";
import { RouteView } from "@/pages/RouteView";

function SplashScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <p className="animate-pulse text-sm font-medium text-slate-500 dark:text-slate-400">
        Yuklanmoqda...
      </p>
    </div>
  );
}

function Root() {
  const { isReady, user } = useAuth();
  const { path, navigate } = useRouter();

  const loginSahifa = path === "/login" || path === "/login/";
  // Kiosk — mustaqil, to'liq ekranli rejim (auth talab qilmaydi).
  const kioskSahifa = path === "/kiosk" || path === "/kiosk/";

  // `/web` prefiksi bilan kelgan havolalar router tomonidan avtomatik olib tashlanadi
  // (`stripBase`), shuning uchun bu yerda qo'shimcha normallashtirish kerak emas.

  useEffect(() => {
    if (!isReady || kioskSahifa) return;
    if (!user && !loginSahifa) {
      navigate("/login", { replace: true });
    } else if (user && loginSahifa) {
      navigate("/", { replace: true });
    }
  }, [isReady, user, loginSahifa, kioskSahifa, navigate]);

  if (kioskSahifa) return <KioskPage />;
  if (!isReady) return <SplashScreen />;
  if (!user) return <LoginPage />;
  if (loginSahifa) return <SplashScreen />;

  return (
    <AppShell>
      <RouteView />
    </AppShell>
  );
}

export function App() {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <AuthProvider>
            <AppBackground />
            <Root />
          </AuthProvider>
        </ThemeProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
