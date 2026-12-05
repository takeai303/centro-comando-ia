"use client";
// Presença online: avisa o servidor a cada 30 s que o painel está aberto (Escritório Virtual)
import { useEffect } from "react";

export function PresenceBeat() {
  useEffect(() => {
    const beat = () => { if (document.visibilityState !== "hidden") fetch("/api/team/presence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) }).catch(() => {}); };
    beat();
    const t = setInterval(beat, 30000);
    document.addEventListener("visibilitychange", beat);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", beat); };
  }, []);
  return null;
}
