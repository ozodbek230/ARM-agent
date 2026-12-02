import type { ElementType } from "react";
import {
  BarChart3,
  BookOpen,
  BookMarked,
  Bot,
  ClipboardList,
  Inbox,
  Library,
  Timer,
  Users,
} from "lucide-react";
import type { Rol } from "@/types/auth";

export interface MenuItem {
  id: string;
  label: string;
  path: string;
  icon: ElementType;
}

export interface MenuGroup {
  id: string;
  title: string;
  items: MenuItem[];
  /** Faqat shu rollar ko'radi (bo'sh — hamma uchun). */
  rollar?: Rol[];
}

const XODIM_ROLLARI: Rol[] = ["admin", "librarian"];

/** Rolga mos menyu — xodim guruhlari talaba uchun ko'rinmaydi. */
export function menyuRolgaMos(rol: Rol | undefined): MenuGroup[] {
  return MENYU.filter(
    (group) => !group.rollar || (rol !== undefined && group.rollar.includes(rol)),
  );
}

export const MENYU: MenuGroup[] = [
  {
    id: "kutubxona",
    title: "Kutubxona",
    items: [
      { id: "katalog", label: "Katalog", path: "/", icon: BookOpen },
      { id: "kitoblarim", label: "Mening kitoblarim", path: "/kitoblarim", icon: BookMarked },
      { id: "navbatlarim", label: "Navbatlarim", path: "/navbatlarim", icon: Timer },
      { id: "yordamchi", label: "AI yordamchi", path: "/yordamchi", icon: Bot },
    ],
  },
  {
    id: "xodim",
    title: "Xodim",
    rollar: XODIM_ROLLARI,
    items: [
      { id: "ijaralar", label: "Barcha ijaralar", path: "/ijaralar", icon: ClipboardList },
      { id: "sorovlar", label: "Kiosk so'rovlari", path: "/sorovlar", icon: Inbox },
      { id: "qarzdorlar", label: "Muddati o'tganlar", path: "/qarzdorlar", icon: Timer },
      { id: "navbatlar", label: "Navbatlar", path: "/navbatlar", icon: Users },
      { id: "kitobxonlar", label: "Kitobxonlar", path: "/kitobxonlar", icon: Users },
      { id: "statistika", label: "Statistika", path: "/statistika", icon: BarChart3 },
      { id: "kitoblar", label: "Kitob boshqaruvi", path: "/kitoblar", icon: Library },
    ],
  },
];

export const BARCHA_MENYU: MenuItem[] = MENYU.flatMap((group) => group.items);

export function menyuTopish(path: string): MenuItem | undefined {
  return BARCHA_MENYU.find((item) => item.path === path);
}
