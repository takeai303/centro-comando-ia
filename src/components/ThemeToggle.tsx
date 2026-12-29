"use client";
import { useEffect, useState } from "react";
import { Moon, Sun, PanelLeft } from "lucide-react";
import { BatIcon } from "./BatIcon";

export type Theme = "light" | "dark";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    const read = () => setTheme((document.documentElement.dataset.theme as Theme) || "light");
    read();
    const ob = new MutationObserver(read);
    ob.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => ob.disconnect();
  }, []);
  // Dois temas: Branco e Black (preto de verdade)
  function toggle() {
    const next: Theme = theme === "light" ? "dark" : "light";
    const root = document.documentElement;
    root.dataset.theme = next;
    if (next === "dark") root.dataset.black = "1"; else delete root.dataset.black;
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
    document.cookie = `black=${next === "dark" ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
    setTheme(next);
  }
  return (
    <button onClick={toggle} title={theme === "light" ? "Mudar para o tema Black" : "Mudar para o tema Branco"}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-panel-2 hover:text-ink ${className}`}>
      {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      {theme === "light" ? "Tema Black" : "Tema Branco"}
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

// Tema Black Batman: preto/grafite (estilo Obsidian) em todas as abas, mantendo as cores da logo
export function BlackThemeToggle({ className = "" }: { className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const read = () => setOn(document.documentElement.dataset.black === "1");
    read();
    const ob = new MutationObserver(read);
    ob.observe(document.documentElement, { attributes: true, attributeFilter: ["data-black", "data-theme"] });
    return () => ob.disconnect();
  }, []);
  function toggle() {
    const root = document.documentElement;
    if (on) {
      delete root.dataset.black;
      document.cookie = "black=0; path=/; max-age=31536000; samesite=lax";
    } else {
      root.dataset.black = "1";
      root.dataset.theme = "dark";
      document.cookie = "black=1; path=/; max-age=31536000; samesite=lax";
      document.cookie = "theme=dark; path=/; max-age=31536000; samesite=lax";
    }
    setOn(!on);
  }
  return (
    <button onClick={toggle} title={on ? "Sair do Tema Black Batman" : "Ativar o Tema Black Batman"}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition hover:bg-panel-2 hover:text-ink ${on ? "text-ink" : "text-muted"} ${className}`}>
      <BatIcon className="h-4 w-4" /> {on ? "Sair do Tema Black" : "Tema Black Batman"}
    </button>
  );
}

// Tema Roxo Neon (estilo Logzz): roxo profundo com botões e destaques verdes
export function PurpleThemeToggle({ className = "" }: { className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const read = () => setOn(document.documentElement.dataset.black === "roxo");
    read();
    const ob = new MutationObserver(read);
    ob.observe(document.documentElement, { attributes: true, attributeFilter: ["data-black", "data-theme"] });
    return () => ob.disconnect();
  }, []);
  function toggle() {
    const root = document.documentElement;
    if (on) {
      delete root.dataset.black;
      document.cookie = "black=0; path=/; max-age=31536000; samesite=lax";
    } else {
      root.dataset.black = "roxo";
      root.dataset.theme = "dark";
      document.cookie = "black=roxo; path=/; max-age=31536000; samesite=lax";
      document.cookie = "theme=dark; path=/; max-age=31536000; samesite=lax";
    }
    setOn(!on);
  }
  return (
    <button onClick={toggle} title={on ? "Sair do Tema Roxo Neon" : "Ativar o Tema Roxo Neon"}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition hover:bg-panel-2 hover:text-ink ${on ? "text-ink" : "text-muted"} ${className}`}>
      <span className="h-4 w-4 rounded-full" style={{ background: "linear-gradient(135deg,#5b21b6 0%,#5b21b6 50%,#19e58c 50%,#19e58c 100%)" }} />
      {on ? "Sair do Tema Roxo" : "Tema Roxo Neon"}
    </button>
  );
}
