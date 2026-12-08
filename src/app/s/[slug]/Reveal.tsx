"use client";
// Animação de entrada das seções (para navegadores sem animation-timeline): mostra cada bloco ao rolar a página
import { useEffect } from "react";

export function Reveal() {
  useEffect(() => {
    if (typeof CSS !== "undefined" && CSS.supports?.("animation-timeline: view()")) return;
    const root = document.querySelector(".pm");
    if (!root || !("IntersectionObserver" in window)) return;
    root.classList.add("pm-js");
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("pm-on"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    root.querySelectorAll(".pm-rv").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
