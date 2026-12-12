"use client";
// Alfred realista: foto recortada (fundo transparente) flutuando na tela, com respiração e boca animada quando fala
import { useEffect, useRef } from "react";
import type { FaceLevels, Mouth } from "./AiFace";

export function RealisticAlfred({ src, mouth, getLevels, width = 150, height = 210 }: { src: string; mouth: Mouth; getLevels: () => FaceLevels; width?: number; height?: number }) {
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

    const draw = (now: number) => {
      const L = getRef.current();
      const t = now / 1000;
      let target = 0;
      if (L.state === "speaking") target = L.simulate ? Math.max(0, 0.35 + 0.3 * Math.sin(t * 17) + 0.25 * Math.sin(t * 9.7 + 1)) : Math.min(1, L.out * 7);
      open += (target - open) * (target > open ? 0.5 : 0.22);
      ctx.clearRect(0, 0, W, H);
      if (ready) {
        // encaixa a foto inteira, apoiada embaixo, com respiração e leve flutuação
        const breathe = 1 + 0.008 * Math.sin(t * 1.4);
        const sc = Math.min(W / img.width, H / img.height) * breathe;
        const dw = img.width * sc, dh = img.height * sc;
        const dx = (W - dw) / 2, dy = H - dh + 2 * Math.sin(t * 1.1);
        ctx.drawImage(img, dx, dy, dw, dh);
        const mx = dx + mouth.x * dw, my = dy + mouth.y * dh, mw = Math.max(6, mouth.w * dw), chin = dy + mouth.chin * dh;
        const drop = open * Math.min(6, (chin - my) * 0.22);
        if (drop > 0.4) {
          ctx.save();
          ctx.beginPath(); ctx.ellipse(mx, my + drop * 0.45, mw * 0.42, drop * 0.75 + 0.6, 0, 0, Math.PI * 2);
          const g = ctx.createRadialGradient(mx, my + drop * 0.4, 0, mx, my + drop * 0.4, mw * 0.5);
          g.addColorStop(0, "rgba(20, 4, 8, 0.95)"); g.addColorStop(1, "rgba(60, 20, 25, 0.9)");
          ctx.fillStyle = g; ctx.fill();
          ctx.restore();
          ctx.save();
          ctx.beginPath(); ctx.ellipse(mx, my + (chin - my) * 0.55, mw * 1.25, (chin - my) * 0.75, 0, 0, Math.PI * 2); ctx.clip();
          ctx.beginPath(); ctx.rect(mx - mw * 1.4, my + 0.5, mw * 2.8, chin - my + 12); ctx.clip();
          ctx.drawImage(img, dx, dy + drop, dw, dh);
          ctx.restore();
        }
        // base esfumada (sem corte reto no peito)
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        const fade = ctx.createLinearGradient(0, H * 0.86, 0, H);
        fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(1, "rgba(0,0,0,1)");
        ctx.fillStyle = fade; ctx.fillRect(0, H * 0.86, W, H * 0.14);
        ctx.restore();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [src, mouth, width, height]);

  return <canvas ref={ref} style={{ width, height }} className="alfred-real block" />;
}

// Tira o fundo da foto no próprio navegador (MediaPipe, Apache-2.0): a imagem não sai do computador para isso
export async function removeBackground(dataUrl: string): Promise<string> {
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
  const max = 1024;
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.round(img.width * k), h = Math.round(img.height * k);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, w, h);
  // Já tem fundo transparente? Usa como está.
  const px = ctx.getImageData(0, 0, w, h).data;
  let transparent = 0;
  for (let i = 3; i < px.length; i += 4 * 97) if (px[i] < 20) transparent++;
  if (transparent > (px.length / (4 * 97)) * 0.08) return c.toDataURL("image/png");
  const V = "0.10.14";
  const vision: any = await import(/* webpackIgnore: true */ `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}/vision_bundle.mjs`); // eslint-disable-line @typescript-eslint/no-explicit-any
  const files = await vision.FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}/wasm`);
  const seg = await vision.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite" },
    runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false,
  });
  const r = seg.segment(c);
  const bg: Float32Array = r.confidenceMasks[0].getAsFloat32Array();
  const mw = r.confidenceMasks[0].width, mh = r.confidenceMasks[0].height;
  // máscara na resolução do modelo, ampliada com suavização (borda sem serrilhado)
  const mc = document.createElement("canvas"); mc.width = mw; mc.height = mh;
  const mctx = mc.getContext("2d")!;
  const md = mctx.createImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) { md.data[i * 4 + 3] = Math.round(Math.max(0, Math.min(1, (0.85 - bg[i]) / 0.5)) * 255); }
  mctx.putImageData(md, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.filter = "blur(1px)";
  ctx.drawImage(mc, 0, 0, w, h);
  ctx.restore();
  r.close?.(); seg.close?.();
  return c.toDataURL("image/png");
}
