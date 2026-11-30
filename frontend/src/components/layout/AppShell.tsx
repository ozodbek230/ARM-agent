import { m } from "framer-motion";
import { useState, type ReactNode } from "react";

import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useRouter } from "@/hooks/useRouter";
import { safeTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { path } = useRouter();

  return (
    <div className="relative min-h-screen">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={() => setCollapsed((value) => !value)}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div
        className={cn(
          "transition-[padding] duration-300",
          collapsed ? "lg:pl-[72px]" : "lg:pl-[248px]",
        )}
      >
        <Topbar onOpenMobile={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:pb-12">
          <m.div
            key={path}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={safeTransition({ duration: 0.3, ease: [0.22, 1, 0.36, 1] })}
          >
            {children}
          </m.div>
        </main>
      </div>
    </div>
  );
}
