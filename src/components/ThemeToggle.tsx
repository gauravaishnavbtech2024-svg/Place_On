"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";

function readSavedDark(): boolean {
  try {
    const saved = localStorage.getItem("placeon-theme");
    if (saved === "dark") return true;
    if (saved === "light") return false;
  } catch {
    // Ignore storage errors
  }
  return document.documentElement.classList.contains("dark");
}

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const dark = readSavedDark();
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);
  }, [pathname]);

  useEffect(() => {
    const onSync = () => {
      const dark = readSavedDark();
      setIsDark(dark);
      document.documentElement.classList.toggle("dark", dark);
    };
    window.addEventListener("storage", onSync);
    window.addEventListener("placeon-theme-change", onSync);
    return () => {
      window.removeEventListener("storage", onSync);
      window.removeEventListener("placeon-theme-change", onSync);
    };
  }, []);

  function toggleTheme() {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("placeon-theme", nextDark ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new Event("placeon-theme-change"));
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-100 cursor-pointer"
    >
      {isDark ? (
        <>
          <Sun className="h-3.5 w-3.5 text-amber-400" />
          <span className="hidden sm:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 text-[#2f228c]" />
          <span className="hidden sm:inline">Dark</span>
        </>
      )}
    </button>
  );
}
