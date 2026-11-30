/** Kitob holati (backend `BookStatusValue` bilan mos). */
export type KitobHolati = "available" | "borrowed" | "reserved";

/** GET /books va /books/search javobidagi kitob obyekti. */
export interface Kitob {
  id: number;
  title: string;
  author: string;
  genre: string;
  year: number;
  shelf_location: string;
  status: KitobHolati;
  description: string | null;
  created_at: string;
  updated_at: string;
}

/** GET /books/search javobi. */
export interface KitobQidiruvNatijasi {
  items: Kitob[];
  total: number;
  skip: number;
  limit: number;
  ask_ai: boolean;
  suggestions: string[];
}
