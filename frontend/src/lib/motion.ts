import type { Transition, Variants } from "framer-motion";

/** Foydalanuvchi animatsiyani kamaytirishni so'raganmi? */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const springSoft: Transition = { type: "spring", stiffness: 430, damping: 34 };

/** Kamaytirilgan animatsiya rejimida tranzitsiyani neytrallashtiradi. */
export function safeTransition(transition: Transition = springSoft): Transition {
  if (prefersReducedMotion()) return { duration: 0 };
  return transition;
}

export const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0 },
};

export const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1 },
  exit: { opacity: 0 },
};

/** Fragmentlar uchun yengil ketma-ket kirish. */
export const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
};

export { springSoft };
