import type { Transition } from "framer-motion";

/** Foydalanuvchi animatsiyani kamaytirishni so'raganmi? */
function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const springSoft: Transition = { type: "spring", stiffness: 430, damping: 34 };

/** Kamaytirilgan animatsiya rejimida tranzitsiyani neytrallashtiradi. */
export function safeTransition(transition: Transition = springSoft): Transition {
  if (prefersReducedMotion()) return { duration: 0 };
  return transition;
}
