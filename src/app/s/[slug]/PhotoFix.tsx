"use client";
// Foto que não abre (link do banco de imagens fora do ar) vira outra foto do próprio site que abriu,
// em vez de deixar um quadrado vazio
import { useEffect } from "react";

export function PhotoFix() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-src]"));
    const urls = [...new Set(els.map((e) => e.dataset.src!).filter(Boolean))];
    if (!urls.length) return;
    const ok: string[] = [];
    const bad = new Set<string>();
    let left = urls.length, fixed = false;
    const fix = () => {
      if (fixed) return; fixed = true;
      if (!ok.length) return;
      let i = 0;
      for (const e of els) if (bad.has(e.dataset.src!) || !ok.includes(e.dataset.src!)) { e.style.backgroundImage = `url("${ok[i++ % ok.length]}")`; }
    };
    for (const u of urls) {
      const im = new Image();
      im.onload = () => { ok.push(u); if (--left === 0) fix(); };
      im.onerror = () => { bad.add(u); if (--left === 0) fix(); };
      im.src = u;
    }
    const t = setTimeout(fix, 9000);
    return () => clearTimeout(t);
  }, []);
  return null;
}
