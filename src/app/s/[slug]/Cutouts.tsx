"use client";
// Produtos "recortados" flutuando no topo: fotos de fundo preto + mistura de luz (o preto some) + borda esfumada.
// Sem disco, sem quadrado: só o espeto, o hambúrguer, a pizza... boiando em 3D e girando de leve ao rolar.
import { useEffect, useRef } from "react";

export function Cutouts({ pics }: { pics: string[] }) {
  const els = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const t0 = performance.now();
    const loop = () => {
      const t = (performance.now() - t0) / 1000;
      const y = window.scrollY;
      els.current.forEach((el, i) => {
        if (!el) return;
        const ph = i * 1.9;
        const fy = Math.sin(t * 0.9 + ph) * 14 - y * (0.12 + i * 0.08);
        const fx = Math.cos(t * 0.6 + ph) * 8;
        const ry = Math.sin(t * 0.5 + ph) * 14 + y * 0.03 * (i % 2 ? -1 : 1);
        const rz = Math.sin(t * 0.7 + ph) * 4 + (i === 0 ? -6 : i === 1 ? 10 : -12);
        el.style.transform = `perspective(1100px) translate3d(${fx}px, ${fy}px, 0) rotateY(${ry}deg) rotateZ(${rz}deg)`;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  if (!pics.length) return null;
  const slots = [
    "right-[2%] top-[14%] h-[52vh] w-[52vh] max-h-[560px] max-w-[560px] max-md:right-[-12%] max-md:top-[6%] max-md:h-[44vh] max-md:w-[44vh]",
    "right-[34%] bottom-[8%] h-[24vh] w-[24vh] max-md:hidden",
    "right-[-3%] bottom-[2%] h-[26vh] w-[26vh] max-md:right-[-6%] max-md:bottom-[18%] max-md:h-[18vh] max-md:w-[18vh]",
  ];
  return (
    <div className="pointer-events-none absolute inset-0">
      {pics.slice(0, 3).map((src, i) => (
        <div key={i} ref={(e) => { els.current[i] = e; }} className={`absolute will-change-transform ${slots[i]}`} style={{ mixBlendMode: "screen" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" loading={i ? "lazy" : "eager"} className="h-full w-full object-cover"
            style={{
              filter: "contrast(1.25) brightness(1.05) saturate(1.15)",
              WebkitMaskImage: "radial-gradient(closest-side, #000 55%, rgba(0,0,0,.6) 72%, transparent 100%)",
              maskImage: "radial-gradient(closest-side, #000 55%, rgba(0,0,0,.6) 72%, transparent 100%)",
            }} />
        </div>
      ))}
    </div>
  );
}
