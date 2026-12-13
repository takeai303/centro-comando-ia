"use client";
// Abertura cinematográfica "3D" (jogo de imagens): ao rolar, a câmera avança dentro das fotos (zoom e movimento),
// uma foto se funde na outra e frases grandes aparecem e somem. Com vídeo .mp4, o vídeo avança junto com a rolagem.
import { useEffect, useRef, useState } from "react";
import { Cutouts } from "./Cutouts";

type Line = { kicker?: string; title: string; text?: string };

export function ScrollCinema({ images, lines, video, videoSources, cta, ctaLabel, color, accent, font, upper, hero, orbit = [], round, cutouts = [] }: {
  images: string[]; lines: Line[]; video?: string; videoSources?: string[]; cta?: string | null; ctaLabel: string; color: string; accent: string; font: string; upper?: boolean;
  hero?: string; orbit?: string[]; round?: boolean; cutouts?: string[]; // objeto principal flutuando em 3D + "ingredientes" que se espalham ao rolar
}) {
  const obj = useRef<HTMLDivElement>(null);
  const orb = useRef<(HTMLDivElement | null)[]>([]);
  const dust = useRef<HTMLCanvasElement>(null);
  const [vFail, setVFail] = useState(false);
  const srcs = (video ? [video] : videoSources ?? []).filter(Boolean);
  const hasVideo = srcs.length > 0 && !vFail;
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
      const t = performance.now() / 1000;
      if (obj.current && !reduce) {
        const bob = Math.sin(t * 1.2) * 12;
        obj.current.style.transform = `translate3d(0, ${bob - p * 60}px, 0) rotateX(${(round ? 58 : 18) * (1 - p) + Math.sin(t * 0.8) * 4}deg) rotateY(${Math.sin(t * 0.6) * 10 + p * 25}deg) rotateZ(${round ? p * 220 + t * 6 : Math.sin(t * 0.7) * 3}deg) scale(${0.82 + p * 0.28})`;
      }
      const small = window.innerWidth < 640; // celular: órbita menor para caber na tela
      orb.current.forEach((el, i) => {
        if (!el) return;
        const ang = (i / Math.max(1, orb.current.length)) * Math.PI * 2 + t * 0.25 + p * 3;
        const rad = (small ? 0.58 : 1) * (110 + p * 230) + Math.sin(t + i) * 10;
        el.style.transform = `translate3d(${Math.cos(ang) * rad}px, ${Math.sin(ang) * rad * 0.55 - p * 40}px, ${Math.sin(ang) * 120}px) rotate(${t * 40 + i * 50}deg) scale(${0.7 + p * 0.5})`;
        el.style.opacity = String(Math.min(1, 0.35 + p * 2));
      });
      if (hint.current) hint.current.style.opacity = String(Math.max(0, 1 - p * 8));
      // com vídeo: ele roda em loop e a câmera aproxima conforme a rolagem
      if (vid.current && imgs.current[0]) { imgs.current[0].style.opacity = "1"; imgs.current[0].style.transform = reduce ? "none" : `scale(${1 + p * 0.25})`; }
    };
    let alive = true;
    const loop = () => { if (!alive) return; paint(); raf = requestAnimationFrame(loop); };
    loop();
    // partículas brilhantes subindo (poeira de luz / brasas)
    const cv = dust.current, cx = cv?.getContext("2d");
    let draw = 0;
    if (cv && cx && !reduce) {
      const D = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 2.2, v: 0.0006 + Math.random() * 0.0016, w: Math.random() * 6 }));
      const tick = () => {
        if (!alive) return;
        const W = (cv.width = cv.clientWidth), H = (cv.height = cv.clientHeight);
        cx.clearRect(0, 0, W, H);
        for (const d of D) {
          d.y -= d.v; if (d.y < -0.05) { d.y = 1.05; d.x = Math.random(); }
          const x = (d.x + Math.sin(performance.now() / 1500 + d.w) * 0.01) * W, y = d.y * H;
          const g = cx.createRadialGradient(x, y, 0, x, y, d.r * 3);
          g.addColorStop(0, accent); g.addColorStop(1, "transparent");
          cx.globalAlpha = 0.55; cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, d.r * 3, 0, Math.PI * 2); cx.fill();
        }
        draw = requestAnimationFrame(tick);
      };
      tick();
    }
    return () => { alive = false; if (raf) cancelAnimationFrame(raf); if (draw) cancelAnimationFrame(draw); };
  }, [n, frames.length, hasVideo]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section ref={wrap} className="relative" style={{ height: `${(n + 0.6) * 100}svh` }}>
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-black">
        {hasVideo ? (
          <div ref={(e) => { imgs.current[0] = e; }} className="absolute inset-0 will-change-transform" style={{ background: `linear-gradient(135deg, ${color}, #000)` }}>
            <video ref={vid} autoPlay loop muted playsInline preload="auto" poster={frames[0] || undefined} className="h-full w-full object-cover" onError={() => setVFail(true)}>
              {srcs.map((u, i) => <source key={u} src={u} type="video/mp4" onError={i === srcs.length - 1 ? () => setVFail(true) : undefined} />)}
            </video>
          </div>
        ) : frames.map((src, i) => (
          <div key={i} ref={(e) => { imgs.current[i] = e; }} className="absolute inset-0 will-change-transform" style={{ opacity: i === 0 ? 1 : 0, background: `linear-gradient(135deg, ${color}, #000)` }}>
            {src && <div data-src={src} className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${src}")` }} />}
          </div>
        ))}
        <div className="pointer-events-none absolute inset-0" style={{ background: hero ? `radial-gradient(ellipse at 70% 50%, ${color}40, transparent 60%), linear-gradient(90deg, rgba(0,0,0,.88) 0%, rgba(0,0,0,.7) 50%, rgba(0,0,0,.55) 100%)` : "linear-gradient(90deg, rgba(0,0,0,.72) 0%, rgba(0,0,0,.35) 45%, rgba(0,0,0,.05) 100%), linear-gradient(0deg, rgba(0,0,0,.65) 0%, transparent 45%)" }} />
        <canvas ref={dust} className="pointer-events-none absolute inset-0 h-full w-full" />
        <Cutouts pics={cutouts} />
        {hero && (
          <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+5.5rem)] flex justify-center md:inset-y-0 md:left-auto md:right-[6%] md:top-0 md:w-[46%] md:items-center" style={{ perspective: "1200px" }}>
            <div className="relative" style={{ transformStyle: "preserve-3d" }}>
              {orbit.slice(0, 6).map((src, i) => (
                <div key={i} ref={(e) => { orb.current[i] = e; }} className="absolute left-1/2 top-1/2 -ml-6 -mt-6 h-12 w-12 overflow-hidden rounded-full border-2 border-white/20 sm:-ml-8 sm:-mt-8 sm:h-16 sm:w-16 shadow-[0_15px_30px_rgba(0,0,0,.6)] md:-ml-11 md:-mt-11 md:h-22 md:w-22" style={{ opacity: 0.4, background: color }}>
                  {src && <div data-src={src} className="h-full w-full bg-cover bg-center" style={{ backgroundImage: `url("${src}")` }} />}
                </div>
              ))}
              <div ref={obj} className={`relative h-[min(52vw,230px)] w-[min(52vw,230px)] sm:h-[min(62vw,300px)] sm:w-[min(62vw,300px)] md:h-[min(34vw,460px)] md:w-[min(34vw,460px)] ${round ? "rounded-full" : "rounded-[2.5rem]"}`} style={{ transformStyle: "preserve-3d", boxShadow: `0 60px 80px -30px rgba(0,0,0,.85), 0 0 80px ${accent}33` }}>
                <div className={`absolute inset-0 overflow-hidden ${round ? "rounded-full" : "rounded-[2.5rem]"} border border-white/15`} style={{ background: color }}>
                  <div className="h-full w-full bg-cover bg-center" style={{ backgroundImage: `url("${hero}")` }} />
                  <div className="absolute inset-0" style={{ background: "radial-gradient(circle at 30% 25%, rgba(255,255,255,.25), transparent 45%)" }} />
                </div>
              </div>
              <div className="absolute -bottom-16 left-1/2 h-8 w-[70%] -translate-x-1/2 rounded-[50%] bg-black/60 blur-xl" />
            </div>
          </div>
        )}
        {lines.map((l, i) => (
          <div key={i} ref={(e) => { txts.current[i] = e; }} className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+12.5rem)] mx-auto w-full max-w-7xl px-6 text-white md:bottom-auto md:top-1/2 md:-translate-y-1/2" style={{ opacity: i === 0 ? 1 : 0 }}>
            {l.kicker && <p className="mb-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.3em]" style={{ color: accent }}><span className="h-px w-8" style={{ background: accent }} />{l.kicker}</p>}
            <h2 className={`max-w-3xl ${hero ? "text-[2.2rem]" : "text-[2.6rem]"} leading-[1.02] sm:text-6xl md:text-[5.4rem] ${upper ? "uppercase tracking-tight" : "font-black tracking-tight"}`} style={{ fontFamily: font, textShadow: "0 10px 40px rgba(0,0,0,.45)" }}>{l.title}</h2>
            {l.text && <p className="mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">{l.text}</p>}
          </div>
        ))}
        {cta && (
          <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+6rem)] mx-auto flex w-full max-w-7xl items-center gap-4 px-6 lg:bottom-28">
            <a href={cta} className="pm-shine inline-flex items-center gap-2 rounded-full px-7 py-4 text-sm font-bold uppercase tracking-wider text-white shadow-2xl transition hover:-translate-y-0.5" style={{ background: color }}>{ctaLabel} →</a>
          </div>
        )}
        <div ref={hint} className="pointer-events-none absolute bottom-24 left-1/2 hidden -translate-x-1/2 flex-col items-center md:flex gap-2 text-[10px] font-bold uppercase tracking-[.3em] text-white/70 md:bottom-32">
          Role para explorar
          <span className="flex h-9 w-5 justify-center rounded-full border border-white/50 pt-1.5"><span className="h-2 w-1 animate-bounce rounded-full bg-white/80" /></span>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10"><div ref={bar} className="h-full origin-left" style={{ background: accent, transform: "scaleX(0)" }} /></div>
      </div>
    </section>
  );
}
