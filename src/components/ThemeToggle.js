"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";

export default function ThemeToggle({ className = "" }) {
  const { theme, mounted, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={mounted && theme === "dark" ? "Ubah ke mode terang" : "Ubah ke mode gelap"}
      title={mounted && theme === "dark" ? "Mode terang" : "Mode gelap"}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-panel text-silver transition-colors hover:bg-panel-raised hover:text-paper ${className}`}
    >
      {mounted ? (
        theme === "dark" ? <Sun size={16} strokeWidth={1.8} /> : <Moon size={16} strokeWidth={1.8} />
      ) : (
        <span className="h-4 w-4" aria-hidden />
      )}
    </button>
  );
}
