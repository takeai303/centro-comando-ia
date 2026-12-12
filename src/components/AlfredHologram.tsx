"use client";
// Alfred: holograma original (mordomo de luz azul) flutuando sobre um projetor, sem fundo e sem moldura
import { useEffect, useRef } from "react";

export type HoloLevels = { state: string; mic: number; out: number; simulate: boolean };

export function AlfredHologram({ getLevels, size = 150 }: { getLevels?: () => HoloLevels; size?: number }) {
  const mouth = useRef<SVGRectElement>(null);
  const glow = useRef<SVGGElement>(null);
  const eyes = useRef<SVGGElement>(null);
  useEffect(() => {
    let raf = 0;
    let t = 0;
    let blink = 0;
    const loop = () => {
      t += 1;
      const l = getLevels?.();
      const speaking = l?.state === "speaking";
      let open = 0;
      if (speaking) open = l!.simulate ? (Math.sin(t / 3.2) * 0.5 + 0.5) * (0.6 + Math.random() * 0.4) : Math.min(1, (l!.out ?? 0) * 9);
      if (mouth.current) { const h = 1.4 + open * 5; mouth.current.setAttribute("height", String(h)); mouth.current.setAttribute("y", String(79 - h / 2)); }
      const hearing = l?.state === "hearing" || l?.state === "listening";
      if (glow.current) glow.current.style.opacity = String(speaking ? 0.95 + open * 0.05 : hearing ? 0.9 : 0.78);
      if (eyes.current) {
        blink = blink > 0 ? blink - 1 : Math.random() < 0.006 ? 8 : 0;
        eyes.current.setAttribute("transform", blink ? "translate(0 58.5) scale(1 0.15) translate(0 -58.5)" : "");
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [getLevels]);

  return (
    <svg viewBox="0 0 120 200" width={size} height={(size * 200) / 120} className="alfred-holo" aria-label="Alfred">
      <defs>
        <linearGradient id="hf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8ff7ff" stopOpacity=".55" />
          <stop offset=".7" stopColor="#38d6ff" stopOpacity=".28" />
          <stop offset="1" stopColor="#38d6ff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#5ce8ff" stopOpacity=".45" />
          <stop offset="1" stopColor="#5ce8ff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="base" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#c8fbff" stopOpacity=".95" />
          <stop offset=".45" stopColor="#3fd8ff" stopOpacity=".6" />
          <stop offset="1" stopColor="#3fd8ff" stopOpacity="0" />
        </radialGradient>
        <pattern id="scan" width="4" height="3" patternUnits="userSpaceOnUse">
          <rect width="4" height="1" fill="#e6feff" opacity=".22" />
        </pattern>
        <filter id="hg" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <clipPath id="body">
          <ellipse cx="60" cy="58" rx="19" ry="23" />
          <rect x="53" y="78" width="14" height="14" />
          <path d="M14 168 C16 138 28 116 50 108 L60 112 L70 108 C92 116 104 138 106 168 Z" />
        </clipPath>
      </defs>

      {/* feixe do projetor */}
      <polygon points="60,190 8,30 112,30" fill="url(#beam)" className="holo-beam" />

      <g className="holo-float">
        <g ref={glow} filter="url(#hg)" className="holo-flicker">
          {/* corpo: paletó, camisa, colete e gravata-borboleta */}
          <path d="M14 168 C16 138 28 116 50 108 L60 112 L70 108 C92 116 104 138 106 168 Z" fill="url(#hf)" stroke="#9cf6ff" strokeWidth="1.1" />
          <path d="M50 108 L60 146 L70 108" fill="#dffcff" fillOpacity=".18" stroke="#bff9ff" strokeWidth=".9" />
          <path d="M50 108 L44 120 L56 132 M70 108 L76 120 L64 132" fill="none" stroke="#9cf6ff" strokeWidth=".9" />
          <path d="M52 100 L60 104 L52 108 Z M68 100 L60 104 L68 108 Z" fill="#c9fbff" fillOpacity=".8" stroke="#e8feff" strokeWidth=".6" />
          <circle cx="60" cy="104" r="1.6" fill="#e8feff" />
          <circle cx="60" cy="126" r="1" fill="#c9fbff" /><circle cx="60" cy="134" r="1" fill="#c9fbff" />
          <path d="M30 150 L30 168 M90 150 L90 168" stroke="#7eeeff" strokeWidth=".6" opacity=".6" />
          {/* pescoço */}
          <rect x="53" y="78" width="14" height="22" rx="4" fill="url(#hf)" stroke="#9cf6ff" strokeWidth=".9" />
          {/* cabeça */}
          <ellipse cx="60" cy="58" rx="19" ry="23" fill="url(#hf)" stroke="#bff9ff" strokeWidth="1.1" />
          <path d="M41 52 C42 38 50 33 60 33 C70 33 78 38 79 52" fill="none" stroke="#bff9ff" strokeWidth=".8" opacity=".7" />
          <ellipse cx="40.5" cy="60" rx="2.4" ry="4.5" fill="url(#hf)" stroke="#9cf6ff" strokeWidth=".7" />
          <ellipse cx="79.5" cy="60" rx="2.4" ry="4.5" fill="url(#hf)" stroke="#9cf6ff" strokeWidth=".7" />
          <path d="M49 51 Q53 49 56 51 M64 51 Q67 49 71 51" fill="none" stroke="#dffcff" strokeWidth=".9" />
          <g ref={eyes}>
            <ellipse cx="52.5" cy="58.5" rx="2.2" ry="1.6" fill="#f0feff" />
            <ellipse cx="67.5" cy="58.5" rx="2.2" ry="1.6" fill="#f0feff" />
          </g>
          <path d="M60 60 L58 69 L61 69.5" fill="none" stroke="#bff9ff" strokeWidth=".7" opacity=".8" />
          <rect ref={mouth} x="54" y="78.3" width="12" height="1.4" rx=".7" fill="#e8feff" />
        </g>
        {/* linhas do holograma */}
        <g clipPath="url(#body)"><rect x="0" y="0" width="120" height="200" fill="url(#scan)" className="holo-scan" /></g>
      </g>

      {/* projetor */}
      <ellipse cx="60" cy="190" rx="34" ry="6" fill="url(#base)" className="holo-base" />
      <ellipse cx="60" cy="190" rx="22" ry="3.4" fill="none" stroke="#c8fbff" strokeWidth=".8" opacity=".9" />
    </svg>
  );
}
