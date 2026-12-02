import { AiAssistant } from "@/components/pages/AiAssistant";
import { AllBorrows } from "@/components/pages/AllBorrows";
import { AllReservations } from "@/components/pages/AllReservations";
import { BookManagement } from "@/components/pages/BookManagement";
import { BookRequests } from "@/components/pages/BookRequests";
import { Catalog } from "@/components/pages/Catalog";
import { MyBooks } from "@/components/pages/MyBooks";
import { MyReservations } from "@/components/pages/MyReservations";
import { Overdue } from "@/components/pages/Overdue";
import { Statistics } from "@/components/pages/Statistics";
import { Users } from "@/components/pages/Users";
import { menyuTopish } from "@/constants/menu";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "@/hooks/useRouter";
import { EmptyState, ErrorState } from "@/components/ui/PageStates";
import { AlertCircle } from "lucide-react";

/** Path bo'yicha sahifani tanlaydi. Rolga mos kelmaydigan panellar yopiladi. */
export function RouteView() {
  const { path, navigate } = useRouter();
  const { user } = useAuth();
  const item = menyuTopish(path);

  if (!item) {
    return (
      <EmptyState
        title="Sahifa topilmadi"
        description="Menyudan mavjud bo'limni tanlang."
      />
    );
  }

  const xodimPaneli = [
    "/ijaralar",
    "/sorovlar",
    "/qarzdorlar",
    "/navbatlar",
    "/kitobxonlar",
    "/statistika",
    "/kitoblar",
  ].includes(item.path);

  if (xodimPaneli && user && user.role === "user") {
    return (
      <ErrorState
        xato="Bu bo'lim faqat kutubxona xodimlari uchun mavjud."
        onRetry={() => navigate("/")}
      />
    );
  }

  switch (item.path) {
    case "/":
      return <Catalog />;
    case "/kitoblarim":
      return <MyBooks />;
    case "/navbatlarim":
      return <MyReservations />;
    case "/yordamchi":
      return <AiAssistant />;
    case "/ijaralar":
      return <AllBorrows />;
    case "/sorovlar":
      return <BookRequests />;
    case "/qarzdorlar":
      return <Overdue />;
    case "/navbatlar":
      return <AllReservations />;
    case "/kitobxonlar":
      return <Users />;
    case "/statistika":
      return <Statistics />;
    case "/kitoblar":
      return <BookManagement />;
    default:
      return (
        <EmptyState
          icon={<AlertCircle className="h-6 w-6" />}
          title={item.label}
          description="Bu bo'lim mavjud emas. Menyudan boshqa bo'limni tanlang."
        />
      );
  }
}
