/** ARM API javob tuzilmalari (FastAPI backendiga mos). */

export type Rol = "admin" | "user" | "librarian";

export interface Foydalanuvchi {
  id: number;
  email: string;
  username: string;
  full_name: string | null;
  role: Rol;
  is_active: boolean;
  created_at: string;
}

export interface TokenJavobi {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface HemisLoginPayload {
  login: string;
  password: string;
  full_name?: string;
}

export interface RegisterPayload {
  email: string;
  username: string;
  password: string;
  full_name?: string;
}
