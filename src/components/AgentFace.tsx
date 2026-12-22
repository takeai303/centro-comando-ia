"use client";
// Rosto do Agente de IA: foto (enviada ou gerada por IA) ou um rosto ilustrado com headset (galeria de 12).
// "" = escolhido automaticamente pelo nome · "face:N" = rosto N da galeria · "data:image/..." = foto.
import { useId, useState } from "react";

type Face = { skin: string; hair: string; style: number; eyes: string; shirt: string; bg: [string, string]; fem?: boolean; beard?: boolean };
export const FACES: Face[] = [
  { skin: "#f1c7a5", hair: "#3b2a20", style: 1, eyes: "#3d6b8f", shirt: "#0f766e", bg: ["#ccfbf1", "#5eead4"] },
  { skin: "#e8b48f", hair: "#1f1a17", style: 2, eyes: "#4a3426", shirt: "#7c3aed", bg: ["#ede9fe", "#a78bfa"], fem: true },
  { skin: "#8d5a3b", hair: "#15110f", style: 4, eyes: "#2f1f16", shirt: "#2563eb", bg: ["#dbeafe", "#60a5fa"] },
  { skin: "#f6d3b8", hair: "#c48a3f", style: 3, eyes: "#3f7a4f", shirt: "#db2777", bg: ["#fce7f3", "#f472b6"], fem: true },
  { skin: "#c68b62", hair: "#2a1d17", style: 0, eyes: "#3a2a20", shirt: "#ea580c", bg: ["#ffedd5", "#fb923c"], beard: true },
  { skin: "#6b4128", hair: "#120d0b", style: 4, eyes: "#2a1a12", shirt: "#0891b2", bg: ["#cffafe", "#22d3ee"], fem: true },
  { skin: "#f3cdb0", hair: "#6b4a2f", style: 5, eyes: "#3d6b8f", shirt: "#334155", bg: ["#e2e8f0", "#94a3b8"] },
  { skin: "#dba07a", hair: "#5a2e1a", style: 2, eyes: "#4a3426", shirt: "#059669", bg: ["#d1fae5", "#34d399"], fem: true },
  { skin: "#a86c48", hair: "#1b1411", style: 1, eyes: "#2f1f16", shirt: "#4f46e5", bg: ["#e0e7ff", "#818cf8"], beard: true },
  { skin: "#f7d9c4", hair: "#1c1c1c", style: 3, eyes: "#2c2c2c", shirt: "#0d9488", bg: ["#ccfbf1", "#2dd4bf"], fem: true },
  { skin: "#e0a984", hair: "#9a9a9a", style: 0, eyes: "#3a4a5a", shirt: "#1e40af", bg: ["#dbeafe", "#93c5fd"] },
  { skin: "#7a4a2e", hair: "#0f0b09", style: 2, eyes: "#24160f", shirt: "#be123c", bg: ["#ffe4e6", "#fb7185"], fem: true },
];

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function faceIndex(avatarUrl: string | undefined, seed: string) {
  const m = /^face:(\d+)$/.exec(avatarUrl ?? "");
  return m ? Number(m[1]) % FACES.length : hash(seed || "agente") % FACES.length;
}

function FaceSvg({ f, size }: { f: Face; size: number }) {
  const id = useId().replace(/:/g, "");
  const shade = "rgba(0,0,0,.12)";
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <defs>
        <radialGradient id={`bg${id}`} cx="50%" cy="35%" r="75%"><stop offset="0" stopColor={f.bg[0]} /><stop offset="1" stopColor={f.bg[1]} /></radialGradient>
        <clipPath id={`c${id}`}><circle cx="50" cy="50" r="50" /></clipPath>
      </defs>
      <g clipPath={`url(#c${id})`}>
        <rect width="100" height="100" fill={`url(#bg${id})`} />
        {/* cabelo de trás (longo) */}
        {f.style === 2 && <path d="M26 44 C22 16 78 16 74 44 L77 80 C70 85 62 82 60 76 L40 76 C38 82 30 85 23 80 Z" fill={f.hair} />}
        {f.style === 4 && f.fem && <path d="M24 46 C18 18 82 18 76 46 C80 60 78 70 70 72 L30 72 C22 70 20 60 24 46 Z" fill={f.hair} />}
        {/* ombros e roupa */}
        <path d="M12 102 C14 80 30 71 50 71 C70 71 86 80 88 102 Z" fill={f.shirt} />
        <path d="M41 71 L50 83 L59 71 Z" fill={f.skin} />
        <path d="M41 71 L50 83 L59 71" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1.6" />
        {/* pescoço */}
        <rect x="42" y="56" width="16" height="17" rx="6" fill={f.skin} />
        <rect x="42" y="60" width="16" height="5" fill={shade} />
        {/* orelhas */}
        <circle cx="29.5" cy="47" r="5" fill={f.skin} /><circle cx="70.5" cy="47" r="5" fill={f.skin} />
        {/* cabeça */}
        <ellipse cx="50" cy="44" rx="20.5" ry="23.5" fill={f.skin} />
        {f.beard && <path d="M30 46 C31 64 40 69 50 69 C60 69 69 64 70 46 C66 56 60 58 50 58 C40 58 34 56 30 46 Z" fill={f.hair} opacity=".9" />}
        {/* cabelo da frente */}
        {f.style === 0 && <path d="M28.5 42 C26 22 40 14.5 52 15.5 C66 16.5 75 26 71.5 42 C68 31 60 26.5 50 27.5 C40 27.5 33 32 28.5 42 Z" fill={f.hair} />}
        {f.style === 1 && <path d="M28.5 44 C25 19 45 11 60 16 C72 20 76 31 71.5 44 C70 34 65 28 57 26 C58 30 52 30 44 29 C36 30 31 36 28.5 44 Z" fill={f.hair} />}
        {f.style === 2 && <path d="M28.5 44 C28 22 46 15 56 17 C68 19 74 30 71.5 46 C66 32 56 25 44 30 C36 33 31 38 28.5 44 Z" fill={f.hair} />}
        {f.style === 3 && <><circle cx="50" cy="15" r="8.5" fill={f.hair} /><path d="M28.5 44 C26 22 42 17 52 18 C64 19 74 27 71.5 44 C68 33 61 28 50 28.5 C40 29 33 34 28.5 44 Z" fill={f.hair} /></>}
        {f.style === 4 && [[30, 34], [33, 25], [40, 19], [49, 17], [58, 19], [66, 24], [70, 33], [36, 28], [45, 23], [55, 23], [63, 29]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill={f.hair} />)}
        {f.style === 5 && <path d="M29.5 40 C29 24 40 19 50 19 C61 19 71 24 70.5 40 C66 31 59 28 50 28 C41 28 34 31 29.5 40 Z" fill={f.hair} opacity=".85" />}
        {/* sobrancelhas */}
        <path d="M37 39.5 Q42 36.5 46 38.6" stroke={f.hair} strokeWidth="1.9" fill="none" strokeLinecap="round" />
        <path d="M54 38.6 Q58 36.5 63 39.5" stroke={f.hair} strokeWidth="1.9" fill="none" strokeLinecap="round" />
        {/* olhos */}
        {[41.5, 58.5].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="45.5" rx="4.1" ry="3.1" fill="#fff" />
            <circle cx={x} cy="45.6" r="2.3" fill={f.eyes} />
            <circle cx={x} cy="45.6" r="1.1" fill="#111" />
            <circle cx={x + 0.9} cy="44.7" r=".7" fill="#fff" />
            {f.fem && <path d={`M${x - 4.3} 44.3 Q${x} 41.4 ${x + 4.3} 44.3`} stroke="#1a1a1a" strokeWidth="1.1" fill="none" />}
          </g>
        ))}
        {/* nariz, bochechas e sorriso */}
        <path d="M50 47 Q48 52.5 49.6 53.5 Q51 54 52 53.3" stroke="rgba(0,0,0,.22)" strokeWidth="1.1" fill="none" strokeLinecap="round" />
        <circle cx="36.5" cy="52" r="3.3" fill="#ff6b6b" opacity=".16" /><circle cx="63.5" cy="52" r="3.3" fill="#ff6b6b" opacity=".16" />
        <path d="M43 57.5 Q50 64.5 57 57.5 Q50 60 43 57.5 Z" fill={f.fem ? "#c2414b" : "#9b3b3b"} />
        <path d="M44.6 58.3 Q50 60.3 55.4 58.3 L55 59.4 Q50 61 45 59.4 Z" fill="#fff" />
        {/* headset de atendimento com microfone */}
        <path d="M27 45 C26 15 74 15 73 45" stroke="#1f2937" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="23.5" y="40.5" width="8" height="13" rx="3.5" fill="#1f2937" />
        <rect x="68.5" y="40.5" width="8" height="13" rx="3.5" fill="#1f2937" />
        <rect x="25" y="43" width="2.2" height="8" rx="1" fill="#22d3ee" opacity=".9" />
        <path d="M28 52 Q30 62.5 41.5 62" stroke="#1f2937" strokeWidth="2" fill="none" strokeLinecap="round" />
        <circle cx="42.5" cy="61.8" r="2.3" fill="#1f2937" /><circle cx="42.5" cy="61.8" r="1" fill="#22d3ee" />
      </g>
    </svg>
  );
}

export function AgentFace({ name = "", seed, avatarUrl, realSrc, size = 40, ring = true, badge = true }: { name?: string; seed?: string; avatarUrl?: string; realSrc?: string; size?: number; ring?: boolean; badge?: boolean }) {
  const photo = avatarUrl?.startsWith("data:image/") || avatarUrl?.startsWith("http") || avatarUrl?.startsWith("/");
  const idx = faceIndex(avatarUrl, seed || name);
  const [noReal, setNoReal] = useState(false); // foto realista da galeria ainda não gerada: usa o rosto ilustrado
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <span className={`block overflow-hidden rounded-full ${ring ? "ring-2 ring-white shadow-md" : ""}`} style={{ width: size, height: size }}>
        {photo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={avatarUrl} alt={name} width={size} height={size} className="h-full w-full object-cover" />
          : noReal ? <FaceSvg f={FACES[idx]} size={size} />
          // eslint-disable-next-line @next/next/no-img-element
          : <img src={realSrc ?? `/api/public/face/${idx}`} alt={name} width={size} height={size} className="h-full w-full object-cover" onError={() => setNoReal(true)} />}
      </span>
      {badge && size >= 32 && (
        <span className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full bg-accent font-black text-on-accent ring-2 ring-white" style={{ width: Math.round(size * 0.34), height: Math.round(size * 0.34), fontSize: Math.max(7, Math.round(size * 0.18)) }}>IA</span>
      )}
    </span>
  );
}
