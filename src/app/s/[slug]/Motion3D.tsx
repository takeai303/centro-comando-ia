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
    return () => offs.forEach((f) => f());
  }, []);
  return null;
}
