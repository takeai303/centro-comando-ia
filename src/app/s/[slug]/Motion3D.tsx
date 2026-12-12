"use client";
// Efeitos 3D dos sites: cartões que inclinam com o mouse/dedo (com brilho), camadas com profundidade (parallax)
// e inclinação suave pelo giroscópio no celular. Respeita "reduzir movimento".
import { useEffect } from "react";

export function Motion3D() {
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector(".pm");
    if (!root) return;
    const tilts = Array.from(root.querySelectorAll<HTMLElement>(".pm-tilt"));
    const depth = Array.from(root.querySelectorAll<HTMLElement>("[data-depth]"));
    const offs: (() => void)[] = [];

    for (const el of tilts) {
      const max = Number(el.dataset.tilt || 10);
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) translateZ(0)`;
        el.style.setProperty("--gx", `${(x + 0.5) * 100}%`); el.style.setProperty("--gy", `${(y + 0.5) * 100}%`); el.style.setProperty("--go", "1");
      };
      const leave = () => { el.style.transform = ""; el.style.setProperty("--go", "0"); };
      el.addEventListener("pointermove", move); el.addEventListener("pointerleave", leave);
      offs.push(() => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); });
    }

    // parallax: mouse (desktop), giroscópio (celular) e rolagem
    let mx = 0, my = 0, sy = window.scrollY, raf = 0;
    const paint = () => {
      raf = 0;
      for (const el of depth) {
        const d = Number(el.dataset.depth || 0);
        el.style.transform = `translate3d(${(mx * d * 30).toFixed(1)}px, ${(my * d * 30 - sy * d * 0.35).toFixed(1)}px, 0)`;
      }
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const onMove = (e: PointerEvent) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; req(); };
    const onScroll = () => { sy = Math.min(window.scrollY, 1400); req(); };
    const onTilt = (e: DeviceOrientationEvent) => { if (e.gamma == null || e.beta == null) return; mx = Math.max(-0.5, Math.min(0.5, e.gamma / 60)); my = Math.max(-0.5, Math.min(0.5, (e.beta - 45) / 60)); req(); };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("deviceorientation", onTilt, { passive: true });
    offs.push(() => { window.removeEventListener("pointermove", onMove); window.removeEventListener("scroll", onScroll); window.removeEventListener("deviceorientation", onTilt); if (raf) cancelAnimationFrame(raf); });
    // Todas as fotos do site em movimento 3D: cada foto inclina e desliza conforme passa pela tela e "respira" sozinha
    const photos = Array.from(root.querySelectorAll<HTMLElement>(".pm-ph3 > div"));
    let alive = true, loopRaf = 0;
    const vh = () => window.innerHeight || 800;
    const loop = () => {
      if (!alive) return;
      const t = performance.now() / 1000, H = vh();
      photos.forEach((el, i) => {
        const r = el.parentElement!.getBoundingClientRect();
        if (r.bottom < -100 || r.top > H + 100) return;
        const d = Math.max(-1, Math.min(1, (r.top + r.height / 2 - H / 2) / H)); // -1 (em cima) .. 1 (embaixo)
        const w = Math.sin(t * 0.6 + i) * 1.5;
        el.style.transform = `perspective(900px) rotateX(${(-d * 9 + w * 0.6).toFixed(2)}deg) rotateY(${(d * 4 + w).toFixed(2)}deg) translate3d(0, ${(-d * 5).toFixed(2)}%, 0) scale(${(1.04 + Math.abs(d) * 0.04 + Math.sin(t * 0.4 + i) * 0.015).toFixed(3)})`;
      });
      loopRaf = requestAnimationFrame(loop);
    };
    loop();
    offs.push(() => { alive = false; cancelAnimationFrame(loopRaf); });
    return () => offs.forEach((f) => f());
  }, []);
  return null;
}
