import { createRoot } from "react-dom/client";
import { CalendarDays, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPage } from "./AdminPage";
import { BookingPage } from "./BookingPage";
import { ThemeSelect } from "./ThemeSelect";
import { ProjectInfo } from "./ProjectInfo";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./style.css";

function App() {
  const admin = location.pathname.replace(/\/$/, "") === "/admin/bookings";
  document.title = admin
    ? "Booking register · Courtside"
    : "Book a court · Courtside";
  return (
    <>
      <header className="mast">
        <div className="shell navbar">
          <a href="/book" className="brand" aria-label="Courtside home">
            <span className="ball-logo" aria-hidden="true" />
            Courtside
          </a>
          <nav aria-label="Main navigation">
            <Button asChild variant={admin ? "ghost" : "secondary"} size="sm">
              <a href="/book" aria-current={!admin ? "page" : undefined}>
                <CalendarDays />
                Book a court
              </a>
            </Button>
            <Button asChild variant={admin ? "secondary" : "ghost"} size="sm">
              <a
                href="/admin/bookings"
                aria-current={admin ? "page" : undefined}
              >
                <ListChecks />
                Admin
              </a>
            </Button>
          </nav>
          <ThemeSelect />
        </div>
      </header>
      <main className="shell">
        {admin ? <AdminPage /> : <BookingPage />}
        <ProjectInfo />
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
