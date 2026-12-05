"use client";
import { useEffect, useState } from "react";
import { Moon, Sun, PanelLeft } from "lucide-react";

export type Theme = "light" | "dark";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    setTheme((document.documentElement.dataset.theme as Theme) || "light");
  }, []);
  function toggle() {
    const next: Theme = theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
    setTheme(next);
  }
  return (
    <button onClick={toggle} title={theme === "light" ? "Mudar para tema escuro" : "Mudar para tema claro"}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-panel-2 hover:text-ink ${className}`}>
      {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      {theme === "light" ? "Tema escuro" : "Tema claro"}
    </button>
  );
}

// Menu lateral claro (branco com ícones em destaque) ou escuro – vale no tema claro
export function SidebarStyleToggle({ className = "" }: { className?: string }) {
  const [style, setStyle] = useState<"light" | "dark">("light");
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    setStyle((document.documentElement.dataset.sidebar as "light" | "dark") || "light");
    setTheme((document.documentElement.dataset.theme as Theme) || "light");
    const ob = new MutationObserver(() => setTheme((document.documentElement.dataset.theme as Theme) || "light"));
    ob.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => ob.disconnect();
  }, []);
  if (theme === "dark") return null;
  function toggle() {
    const next = style === "light" ? "dark" : "light";
    document.documentElement.dataset.sidebar = next;
    document.cookie = `sidebar=${next}; path=/; max-age=31536000; samesite=lax`;
    setStyle(next);
  }
  return (
    <button onClick={toggle} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-panel-2 hover:text-ink ${className}`}>
      <PanelLeft className="h-4 w-4" /> {style === "light" ? "Menu escuro" : "Menu branco"}
    </button>
  );
}
