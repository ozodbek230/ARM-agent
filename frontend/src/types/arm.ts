import type { Kitob } from "./book";
import type { Foydalanuvchi } from "./auth";

/** Ijara holati (backend `BorrowResponse.status`). */
export type IjaraHolati = "active" | "returned" | "overdue" | string;

export interface Ijara {
  id: number;
  user_id: number;
  book_id: number;
  borrow_date: string;
  due_date: string;
  returned_date: string | null;
  status: IjaraHolati;
  /** Necha marta uzaytirilgani (backend `Borrow.extension_count`). */
  extension_count?: number;
  book?: Kitob | null;
  user?: Foydalanuvchi | null;
}

export interface IjaraRoyxati {
  items: Ijara[];
  total: number;
}

/**
 * Bron holati (backend `ReservationStatus` bilan mos):
 * - waiting   — navbatda kutilmoqda
 * - notified  — navbat keldi, kitob saqlanmoqda
 * - cancelled — bekor qilingan
 * - completed — ijaraga olib, yakunlangan
 */
export type BronHolati = "waiting" | "notified" | "cancelled" | "completed" | string;

/** Faol (hali yakunlanmagan) bron holatlari. */
export const FAOL_BRON_HOLATLARI: readonly BronHolati[] = ["waiting", "notified"];

export function bronFaolmi(holat: BronHolati): boolean {
  return FAOL_BRON_HOLATLARI.includes(holat);
}

export interface Bron {
  id: number;
  user_id: number;
  book_id: number;
  reserved_at: string;
  queue_position: number;
  status: BronHolati;
  book?: Kitob | null;
  user?: Foydalanuvchi | null;
}

export interface BronRoyxati {
  items: Bron[];
  total: number;
}

export interface Statistika {
  total_users: number;
  total_books: number;
  total_borrows: number;
  active_borrows: number;
  overdue_borrows: number;
  total_reservations: number;
  active_reservations: number;
}

export interface ChatXabari {
  role: "user" | "assistant";
  text: string;
  books?: Kitob[];
  actions?: string[];
  intent?: string;
  tezSavol?: boolean;
}

/** POST /agent/chat javobi (backend `ChatResponse`). */
export interface ChatJavobi {
  response_text: string;
  recommended_books: Kitob[];
  suggested_actions: string[];
  session_id: string;
  intent: string;
}

/** GET /agent/faq elementlari. */
export interface FAQElementi {
  question: string;
  answer: string;
  keywords?: string[];
}

export interface FAQJavobi {
  items: FAQElementi[];
}
