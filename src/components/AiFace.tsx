"use client";
import { useEffect, useRef } from "react";

// Rosto holográfico da Secretária IA (metade humana, metade circuitos), desenhado em tempo real:
// a boca acompanha o volume da voz da IA, os olhos piscam e seguem, a onda reage ao seu microfone.
export type FaceLevels = { state: "idle" | "listening" | "hearing" | "thinking" | "speaking"; mic: number; out: number; simulate: boolean };

type P = { x: number; y: number; vx: number; vy: number };

export function AiFace({ getLevels, width = 340, height = 300 }: { getLevels: () => FaceLevels; width?: number; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const getRef = useRef(getLevels);
  getRef.current = getLevels;

  useEffect(() => {
    const canvas = ref.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(dpr, dpr);
    const W = width, H = height, cx = W / 2, cy = H * 0.5;
    const S = Math.min(W, H) / 245; // escala do rosto

    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const parts: P[] = Array.from({ length: 46 }, () => ({ x: rnd() * W, y: rnd() * H, vx: (rnd() - 0.5) * 0.25, vy: (rnd() - 0.5) * 0.25 }));
    // trilhas de circuito do lado direito do rosto (fixas)
    const traces = Array.from({ length: 13 }, (_, i) => {
      const y = cy - 80 * S + i * 13 * S;
      const x0 = cx + (4 + rnd() * 10) * S;
      const len = (30 + rnd() * 55) * S;
      const bend = rnd() > 0.5 ? (rnd() - 0.5) * 16 * S : 0;
      return { y, x0, len, bend, node: rnd() > 0.35 };
    });

    let mouth = 0, raf = 0, blinkAt = performance.now() + 2500, lookX = 0, lookY = 0, lookTX = 0, lookTY = 0, nextLook = 0;
    const cyan = (a: number) => `rgba(56, 220, 255, ${a})`;

    const headPath = () => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 98 * S);
      ctx.bezierCurveTo(cx + 62 * S, cy - 98 * S, cx + 76 * S, cy - 40 * S, cx + 72 * S, cy + 8 * S);
      ctx.bezierCurveTo(cx + 68 * S, cy + 62 * S, cx + 34 * S, cy + 104 * S, cx, cy + 106 * S);
      ctx.bezierCurveTo(cx - 34 * S, cy + 104 * S, cx - 68 * S, cy + 62 * S, cx - 72 * S, cy + 8 * S);
      ctx.bezierCurveTo(cx - 76 * S, cy - 40 * S, cx - 62 * S, cy - 98 * S, cx, cy - 98 * S);
      ctx.closePath();
    };

    const draw = (now: number) => {
      const L = getRef.current();
      const t = now / 1000;
      // ----- boca: segue o volume da voz (ou simula quando o áudio não dá para medir)
      let target = 0;
      if (L.state === "speaking") target = L.simulate ? Math.max(0, 0.35 + 0.3 * Math.sin(t * 17) + 0.25 * Math.sin(t * 9.7 + 1)) : Math.min(1, L.out * 7);
      mouth += (target - mouth) * (target > mouth ? 0.55 : 0.25);
      const wave = L.state === "speaking" ? Math.max(mouth, 0.15) : L.state === "hearing" ? Math.min(1, L.mic * 9) : L.state === "thinking" ? 0.18 : 0.06;

      ctx.clearRect(0, 0, W, H);
      // fundo
      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(W, H) * 0.75);
      bg.addColorStop(0, "#06203a"); bg.addColorStop(0.55, "#030b1a"); bg.addColorStop(1, "#01040b");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // anéis (vórtice)
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath();
        ctx.strokeStyle = cyan(0.05 + (L.state === "hearing" ? wave * 0.15 : 0));
        ctx.lineWidth = 1;
        ctx.arc(cx, cy, (70 + i * 26 + Math.sin(t * 1.2 + i) * 3 + (L.state === "hearing" ? wave * 12 : 0)) * S, 0, Math.PI * 2);
        ctx.stroke();
      }
      // rede de partículas
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
      }
      ctx.lineWidth = 0.6;
      for (let i = 0; i < parts.length; i++) {
        for (let j = i + 1; j < parts.length; j++) {
          const dx = parts[i].x - parts[j].x, dy = parts[i].y - parts[j].y, d = Math.hypot(dx, dy);
          if (d < 62) { ctx.strokeStyle = cyan(0.18 * (1 - d / 62)); ctx.beginPath(); ctx.moveTo(parts[i].x, parts[i].y); ctx.lineTo(parts[j].x, parts[j].y); ctx.stroke(); }
        }
        ctx.fillStyle = cyan(0.7); ctx.beginPath(); ctx.arc(parts[i].x, parts[i].y, 1.3, 0, Math.PI * 2); ctx.fill();
      }
      // onda sonora horizontal
      for (const [alpha, k] of [[0.85, 1], [0.35, 1.7]] as const) {
        ctx.beginPath();
        ctx.strokeStyle = cyan(alpha); ctx.lineWidth = k === 1 ? 1.6 : 1;
        ctx.shadowColor = cyan(0.9); ctx.shadowBlur = 8;
        for (let x = 0; x <= W; x += 3) {
          const fall = Math.abs(x - cx) < 80 * S ? 0.25 : 1;
          const amp = (4 + wave * 34) * S * fall;
          const y = cy + 14 * S + Math.sin(x * 0.045 * k + t * 6) * amp * Math.sin(x * 0.011 + t * 2.3) + Math.sin(x * 0.13 + t * 11) * amp * 0.25;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;

      // ----- cabeça
      ctx.save();
      headPath();
      const skin = ctx.createLinearGradient(cx - 80 * S, 0, cx + 80 * S, 0);
      skin.addColorStop(0, "rgba(150, 185, 210, 0.5)"); skin.addColorStop(0.5, "rgba(90, 140, 180, 0.38)"); skin.addColorStop(0.5, "rgba(10, 40, 70, 0.55)"); skin.addColorStop(1, "rgba(5, 25, 50, 0.6)");
      ctx.fillStyle = skin; ctx.fill();
      ctx.clip();
      // sombreado lado humano
      const shade = ctx.createRadialGradient(cx - 30 * S, cy - 20 * S, 5, cx - 20 * S, cy, 110 * S);
      shade.addColorStop(0, "rgba(220, 240, 255, 0.22)"); shade.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = shade; ctx.fillRect(cx - 90 * S, cy - 110 * S, 90 * S, 220 * S);
      // circuitos lado direito
      ctx.strokeStyle = cyan(0.75); ctx.lineWidth = 1.1;
      for (const tr of traces) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 3 + tr.y * 0.05);
        ctx.strokeStyle = cyan(0.35 + 0.45 * pulse);
        ctx.beginPath(); ctx.moveTo(tr.x0, tr.y); ctx.lineTo(tr.x0 + tr.len * 0.6, tr.y); ctx.lineTo(tr.x0 + tr.len, tr.y + tr.bend); ctx.stroke();
        if (tr.node) { ctx.fillStyle = cyan(0.9); ctx.beginPath(); ctx.arc(tr.x0 + tr.len, tr.y + tr.bend, 2 * S, 0, Math.PI * 2); ctx.fill(); }
      }
      // linha de varredura (pensando)
      if (L.state === "thinking") {
        const sy = cy - 100 * S + ((t * 120) % (210 * S));
        const g = ctx.createLinearGradient(0, sy - 12, 0, sy + 2);
        g.addColorStop(0, "rgba(56,220,255,0)"); g.addColorStop(1, "rgba(56,220,255,0.55)");
        ctx.fillStyle = g; ctx.fillRect(cx - 80 * S, sy - 12, 160 * S, 14);
      }
      ctx.restore();
      // contorno e divisão
      headPath(); ctx.strokeStyle = cyan(0.65); ctx.lineWidth = 1.4; ctx.shadowColor = cyan(1); ctx.shadowBlur = 10; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.setLineDash([3, 4]); ctx.strokeStyle = cyan(0.35); ctx.beginPath(); ctx.moveTo(cx, cy - 98 * S); ctx.lineTo(cx, cy + 106 * S); ctx.stroke(); ctx.setLineDash([]);

      // ----- olhos (piscar + olhar)
      if (now > nextLook) { lookTX = (Math.random() - 0.5) * 4; lookTY = (Math.random() - 0.5) * 2; nextLook = now + 1200 + Math.random() * 2200; }
      lookX += (lookTX - lookX) * 0.08; lookY += (lookTY - lookY) * 0.08;
      if (now > blinkAt + 160) blinkAt = now + 2600 + Math.random() * 3000;
      const blink = now > blinkAt ? Math.max(0.08, Math.abs(Math.cos(((now - blinkAt) / 160) * Math.PI))) : 1;
      for (const side of [-1, 1]) {
        const ex = cx + side * 26 * S, ey = cy - 16 * S, ew = 15 * S, eh = 7 * S * blink;
        ctx.beginPath(); ctx.moveTo(ex - ew, ey); ctx.quadraticCurveTo(ex, ey - eh * 1.4, ex + ew, ey); ctx.quadraticCurveTo(ex, ey + eh * 1.2, ex - ew, ey); ctx.closePath();
        ctx.fillStyle = side < 0 ? "rgba(230, 245, 255, 0.85)" : "rgba(8, 30, 55, 0.9)"; ctx.fill();
        ctx.strokeStyle = cyan(0.8); ctx.lineWidth = 1; ctx.stroke();
        if (blink > 0.3) {
          ctx.save(); ctx.clip();
          const ix = ex + lookX * S, iy = ey + lookY * S;
          const ir = ctx.createRadialGradient(ix, iy, 0, ix, iy, 6 * S);
          ir.addColorStop(0, "#e0fbff"); ir.addColorStop(0.35, side < 0 ? "#2f7fb5" : "#38dcff"); ir.addColorStop(1, side < 0 ? "#0c3555" : "#0a6f9a");
          ctx.fillStyle = ir; ctx.beginPath(); ctx.arc(ix, iy, 6 * S, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#020812"; ctx.beginPath(); ctx.arc(ix, iy, 2.3 * S, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.beginPath(); ctx.arc(ix - 1.8 * S, iy - 1.8 * S, 1.1 * S, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        // sobrancelha
        ctx.beginPath(); ctx.strokeStyle = side < 0 ? "rgba(200, 230, 255, 0.55)" : cyan(0.6); ctx.lineWidth = 2 * S;
        const lift = L.state === "hearing" ? 2 * S : 0;
        ctx.moveTo(ex - 16 * S, ey - 14 * S - lift); ctx.quadraticCurveTo(ex, ey - 20 * S - lift, ex + 16 * S, ey - 13 * S - lift); ctx.stroke();
      }
      // nariz
      ctx.beginPath(); ctx.strokeStyle = "rgba(190, 225, 255, 0.45)"; ctx.lineWidth = 1.2;
      ctx.moveTo(cx - 2 * S, cy - 8 * S); ctx.lineTo(cx - 5 * S, cy + 22 * S); ctx.quadraticCurveTo(cx, cy + 27 * S, cx + 7 * S, cy + 23 * S); ctx.stroke();

      // ----- boca (sincronizada com a voz)
      const my = cy + 48 * S, mw = 21 * S, open = mouth * 15 * S;
      ctx.beginPath();
      ctx.moveTo(cx - mw, my);
      ctx.quadraticCurveTo(cx - mw * 0.5, my - 4 * S - open * 0.15, cx, my - 2.5 * S - open * 0.2);
      ctx.quadraticCurveTo(cx + mw * 0.5, my - 4 * S - open * 0.15, cx + mw, my);
      ctx.quadraticCurveTo(cx, my + 4 * S + open, cx - mw, my);
      ctx.closePath();
      ctx.fillStyle = open > 1 ? "rgba(5, 20, 40, 0.95)" : "rgba(150, 190, 220, 0.35)"; ctx.fill();
      ctx.strokeStyle = cyan(0.85); ctx.lineWidth = 1.3; ctx.shadowColor = cyan(1); ctx.shadowBlur = 6 + mouth * 10; ctx.stroke(); ctx.shadowBlur = 0;
      if (open > 3) { // brilho interno ao falar
        const mg = ctx.createRadialGradient(cx, my + open * 0.35, 0, cx, my + open * 0.35, mw);
        mg.addColorStop(0, cyan(0.35 * mouth)); mg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = mg; ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [width, height]);

  return <canvas ref={ref} style={{ width, height }} className="block rounded-xl" />;
}

// Rosto REALISTA (foto gerada pela IA ou enviada): a mandíbula abaixa no ritmo da voz,
// com brilho holográfico, linhas de varredura, partículas e onda sonora reagindo ao áudio.
export type Mouth = { x: number; y: number; w: number; chin: number };

export function PortraitFace({ src, mouth, getLevels, width = 340, height = 300 }: { src: string; mouth: Mouth; getLevels: () => FaceLevels; width?: number; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const getRef = useRef(getLevels);
  getRef.current = getLevels;

  useEffect(() => {
    const canvas = ref.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(dpr, dpr);
    const W = width, H = height;
    const img = new Image();
    let ready = false, raf = 0, open = 0;
    img.onload = () => { ready = true; };
    img.src = src;
    const cyan = (a: number) => `rgba(56, 220, 255, ${a})`;
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const parts = Array.from({ length: 26 }, () => ({ x: rnd() * W, y: rnd() * H, vx: (rnd() - 0.5) * 0.2, vy: (rnd() - 0.5) * 0.2 }));

    const draw = (now: number) => {
      const L = getRef.current();
      const t = now / 1000;
      let target = 0;
      if (L.state === "speaking") target = L.simulate ? Math.max(0, 0.35 + 0.3 * Math.sin(t * 17) + 0.25 * Math.sin(t * 9.7 + 1)) : Math.min(1, L.out * 7);
      open += (target - open) * (target > open ? 0.5 : 0.22);
      const wave = L.state === "speaking" ? Math.max(open, 0.15) : L.state === "hearing" ? Math.min(1, L.mic * 9) : 0.08;

      ctx.fillStyle = "#020814"; ctx.fillRect(0, 0, W, H);
      if (ready) {
        // enquadramento "cover" focado no rosto (respiração sutil)
        const breathe = 1 + 0.006 * Math.sin(t * 1.4);
        const sc = Math.max(W / img.width, H / img.height) * 1.08 * breathe;
        const dw = img.width * sc, dh = img.height * sc;
        const ox = W / 2 - mouth.x * dw, oy = H * 0.62 - mouth.y * dh; // boca um pouco abaixo do centro
        const dx = Math.min(0, Math.max(W - dw, ox)), dy = Math.min(0, Math.max(H - dh, oy));
        ctx.drawImage(img, dx, dy, dw, dh);
        // fala: abre a boca e desce a mandíbula
        const mx = dx + mouth.x * dw, my = dy + mouth.y * dh, mw = Math.max(18, mouth.w * dw), chin = dy + mouth.chin * dh;
        const drop = open * Math.min(10, (chin - my) * 0.22);
        if (drop > 0.6) {
          ctx.save();
          ctx.beginPath(); ctx.ellipse(mx, my + drop * 0.45, mw * 0.42, drop * 0.75 + 1, 0, 0, Math.PI * 2);
          const g = ctx.createRadialGradient(mx, my + drop * 0.4, 0, mx, my + drop * 0.4, mw * 0.5);
          g.addColorStop(0, "rgba(20, 4, 8, 0.95)"); g.addColorStop(1, "rgba(60, 20, 25, 0.9)");
          ctx.fillStyle = g; ctx.fill();
          ctx.restore();
          // mandíbula (lábio inferior até o queixo) deslocada para baixo
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(mx, my + (chin - my) * 0.55, mw * 1.25, (chin - my) * 0.75, 0, 0, Math.PI * 2);
          ctx.clip();
          ctx.beginPath(); ctx.rect(mx - mw * 1.4, my + 1, mw * 2.8, chin - my + 20); ctx.clip();
          ctx.drawImage(img, dx, dy + drop, dw, dh);
          ctx.restore();
        }
      }
      // vinheta + brilho azul
      const vg = ctx.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(1, 6, 16, 0.85)");
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = `rgba(30, 140, 255, ${0.08 + wave * 0.08})`; ctx.globalCompositeOperation = "screen"; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = "source-over";
      // partículas
      for (const p of parts) {
        p.x = (p.x + p.vx + W) % W; p.y = (p.y + p.vy + H) % H;
        ctx.fillStyle = cyan(0.55); ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, Math.PI * 2); ctx.fill();
      }
      // onda sonora nas laterais
      ctx.shadowColor = cyan(0.9); ctx.shadowBlur = 8;
      for (const side of [0, 1]) {
        ctx.beginPath(); ctx.strokeStyle = cyan(0.85); ctx.lineWidth = 1.5;
        const x0 = side ? W * 0.74 : 0, x1 = side ? W : W * 0.26;
        for (let x = x0; x <= x1; x += 2) {
          const edge = side ? (x - x0) / (x1 - x0) : 1 - (x - x0) / (x1 - x0);
          const amp = (3 + wave * 30) * (0.3 + edge * 0.7);
          const y = H * 0.56 + Math.sin(x * 0.09 + t * 7) * amp * Math.sin(x * 0.02 + t * 2) + Math.sin(x * 0.27 + t * 13) * amp * 0.3;
          if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      // linhas de varredura holográficas
      ctx.fillStyle = "rgba(120, 220, 255, 0.035)";
      for (let y = (t * 18) % 4; y < H; y += 4) ctx.fillRect(0, y, W, 1);
      if (L.state === "thinking") {
        const sy = (t * 140) % H;
        const g = ctx.createLinearGradient(0, sy - 18, 0, sy);
        g.addColorStop(0, "rgba(56,220,255,0)"); g.addColorStop(1, "rgba(56,220,255,0.45)");
        ctx.fillStyle = g; ctx.fillRect(0, sy - 18, W, 18);
      }
      if (L.state === "hearing") {
        ctx.strokeStyle = cyan(0.25 + wave * 0.4); ctx.lineWidth = 2;
        ctx.strokeRect(3, 3, W - 6, H - 6);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [src, mouth, width, height]);

  return <canvas ref={ref} style={{ width, height }} className="block rounded-xl" />;
}
