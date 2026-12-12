"use client";
// Abertura cinematográfica "3D" (jogo de imagens): ao rolar, a câmera avança dentro das fotos (zoom e movimento),
// uma foto se funde na outra e frases grandes aparecem e somem. Com vídeo .mp4, o vídeo avança junto com a rolagem.
import { useEffect, useRef } from "react";

type Line = { kicker?: string; title: string; text?: string };

export function ScrollCinema({ images, lines, video, cta, ctaLabel, color, accent, font, upper }: {
  images: string[]; lines: Line[]; video?: string; cta?: string | null; ctaLabel: string; color: string; accent: string; font: string; upper?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const imgs = useRef<(HTMLDivElement | null)[]>([]);
  const txts = useRef<(HTMLDivElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const pics = images.length ? images : [""];
  const n = Math.max(lines.length, 3);
  const frames = Array.from({ length: n }, (_, i) => pics[i % pics.length]);
  // movimento de câmera diferente em cada foto (entra, desliza, sobe)
  const moves = [[0, 0, 1.0, 1.32], [-4, 2, 1.12, 1.4], [3, -3, 1.05, 1.35], [0, 4, 1.15, 1.45], [-3, -2, 1.0, 1.3]];

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const paint = () => {
      raf = 0;
      const el = wrap.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      const p = Math.max(0, Math.min(1, -r.top / Math.max(1, total)));
      const seg = p * n;
      frames.forEach((_, i) => {
        const im = imgs.current[i], tx = txts.current[i];
        const local = seg - i; // 0..1 enquanto é a cena atual
        const [mx, my, s0, s1] = moves[i % moves.length];
        const t = Math.max(0, Math.min(1, local));
        const op = i === 0 ? (local < 1 ? 1 : Math.max(0, 1 - (local - 1) * 3)) : local < -0.33 ? 0 : local < 0 ? (local + 0.33) * 3 : local < 1 ? 1 : Math.max(0, 1 - (local - 1) * 3);
        if (im) {
          im.style.opacity = String(i === n - 1 && local >= 1 ? 1 : op);
          im.style.transform = reduce ? "none" : `translate3d(${mx * t}%, ${my * t}%, 0) scale(${s0 + (s1 - s0) * t})`;
        }
        if (tx) {
          const a = local < 0.08 ? (i === 0 ? 1 : local / 0.08) : local > 0.82 ? Math.max(0, (1 - local) / 0.18) : 1;
          const last = i === n - 1 && local >= 0.82;
          tx.style.opacity = String(Math.max(0, Math.min(1, last ? 1 : a)));
          tx.style.transform = `translate3d(0, ${(1 - Math.max(0, Math.min(1, a))) * 40}px, 0)`;
          tx.style.filter = `blur(${(1 - Math.max(0, Math.min(1, last ? 1 : a))) * 8}px)`;
        }
      });
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      if (hint.current) hint.current.style.opacity = String(Math.max(0, 1 - p * 8));
      const v = vid.current;
      if (v && v.duration) v.currentTime = Math.min(v.duration - 0.05, p * v.duration);
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(paint); };
    paint();
    window.addEventListener("scroll", req, { passive: true });
    window.addEventListener("resize", req);
    return () => { window.removeEventListener("scroll", req); window.removeEventListener("resize", req); if (raf) cancelAnimationFrame(raf); };
  }, [n, frames.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section ref={wrap} className="relative" style={{ height: `${(n + 0.6) * 100}svh` }}>
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-black">
        {video ? (
          <video ref={vid} src={video} muted playsInline preload="auto" className="absolute inset-0 h-full w-full object-cover" />
        ) : frames.map((src, i) => (
          <div key={i} ref={(e) => { imgs.current[i] = e; }} className="absolute inset-0 will-change-transform" style={{ opacity: i === 0 ? 1 : 0, background: `linear-gradient(135deg, ${color}, #000)` }}>
            {src && <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${src}")` }} />}
          </div>
        ))}
        <div className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(90deg, rgba(0,0,0,.72) 0%, rgba(0,0,0,.35) 45%, rgba(0,0,0,.05) 100%), linear-gradient(0deg, rgba(0,0,0,.65) 0%, transparent 45%)" }} />
        {lines.map((l, i) => (
          <div key={i} ref={(e) => { txts.current[i] = e; }} className="absolute inset-x-0 bottom-[22%] mx-auto w-full max-w-7xl px-6 text-white md:bottom-auto md:top-1/2 md:-translate-y-1/2" style={{ opacity: i === 0 ? 1 : 0 }}>
            {l.kicker && <p className="mb-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.3em]" style={{ color: accent }}><span className="h-px w-8" style={{ background: accent }} />{l.kicker}</p>}
            <h2 className={`max-w-3xl text-[2.6rem] leading-[1.02] sm:text-6xl md:text-[5.4rem] ${upper ? "uppercase tracking-tight" : "font-black tracking-tight"}`} style={{ fontFamily: font, textShadow: "0 10px 40px rgba(0,0,0,.45)" }}>{l.title}</h2>
            {l.text && <p className="mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">{l.text}</p>}
          </div>
        ))}
        {cta && (
          <div className="absolute inset-x-0 bottom-8 mx-auto flex w-full max-w-7xl items-center gap-4 px-6">
            <a href={cta} className="pm-shine inline-flex items-center gap-2 rounded-full px-7 py-4 text-sm font-bold uppercase tracking-wider text-white shadow-2xl transition hover:-translate-y-0.5" style={{ background: color }}>{ctaLabel} →</a>
          </div>
        )}
        <div ref={hint} className="pointer-events-none absolute bottom-24 right-6 flex flex-col items-center gap-2 text-[10px] font-bold uppercase tracking-[.3em] text-white/70 md:bottom-10">
          Role para explorar
          <span className="flex h-9 w-5 justify-center rounded-full border border-white/50 pt-1.5"><span className="h-2 w-1 animate-bounce rounded-full bg-white/80" /></span>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10"><div ref={bar} className="h-full origin-left" style={{ background: accent, transform: "scaleX(0)" }} /></div>
      </div>
    </section>
  );
}
