import "./globals.css";
import SessionProviderClient from "@/components/SessionProviderClient";
import { ThemeProvider } from "@/components/ThemeProvider";
import { DataProvider } from "@/lib/store";

export const metadata = {
  title: "Ovation — Tiket Konser",
  description: "Cari, pesan, dan kelola tiket konser dari satu tempat.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("ovation-theme");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d);}catch(e){document.documentElement.classList.add("dark");}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning className="min-h-screen bg-ink text-paper antialiased">
        <ThemeProvider>
          <SessionProviderClient>
            <DataProvider>{children}</DataProvider>
          </SessionProviderClient>
        </ThemeProvider>
      </body>
    </html>
  );
}
