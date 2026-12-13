"use client";
import { useEffect, useState } from "react";
import { Eye, EyeOff, Volume2, VolumeX } from "lucide-react";
import { brl } from "@/lib/format";

// "Olho mágico": esconde/mostra valores financeiros em todo o painel (lembrado no navegador)
const KEY = "drb_hide_values";
export function useHideValues(): [boolean, () => void] {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try { setHidden(localStorage.getItem(KEY) === "1"); } catch { /* ignore */ }
    const h = () => { try { setHidden(localStorage.getItem(KEY) === "1"); } catch { /* ignore */ } };
    window.addEventListener("drb-hide-values", h);
    return () => window.removeEventListener("drb-hide-values", h);
  }, []);
  const toggle = () => {
    try { localStorage.setItem(KEY, hidden ? "0" : "1"); } catch { /* ignore */ }
    window.dispatchEvent(new Event("drb-hide-values"));
  };
  return [hidden, toggle];
}

export function Money({ value, className }: { value: number | null | undefined; className?: string }) {
  const [hidden] = useHideValues();
  if (value === null || value === undefined) return <span className={className}>—</span>;
  return <span className={className}>{hidden ? "R$ •••••" : brl(value)}</span>;
}

export function EyeToggle() {
  const [hidden, toggle] = useHideValues();
  return (
    <button onClick={toggle} title={hidden ? "Mostrar valores" : "Esconder valores"} className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-muted hover:text-ink">
      {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} <span className="hidden sm:inline">{hidden ? "Mostrar" : "Ocultar"}</span>
    </button>
  );
}

// Som de caixa registradora (sintetizado no navegador, sem arquivo externo)
// Som tradicional de caixa registradora ("ka-ching" + gaveta + moedas) – arquivo em /public/sounds
let cashAudio: HTMLAudioElement | null = null;
function cashEl() {
  if (!cashAudio) { cashAudio = new Audio("/sounds/caixa-registradora.mp3"); cashAudio.preload = "auto"; cashAudio.volume = 1; }
  return cashAudio;
}
// iPhone (iOS 17+): toca como "reprodução" para sair pelo alto-falante mesmo com a chave do silencioso ligada
function loudSession() {
  try {
    const as = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (!as || as.type === "play-and-record") return; // Alfred com o microfone aberto: não mexe
    as.type = "playback";
    setTimeout(() => { try { as.type = "auto"; } catch { /* ignore */ } }, 3000);
  } catch { /* ignore */ }
}
export function playCashRegister() {
  loudSession();
  try {
    const a = cashEl(); // o mesmo elemento já liberado no 1º toque (necessário no iPhone/Android)
    a.muted = false; a.volume = 1; a.currentTime = 0;
    a.play().catch(() => synthCash());
  } catch { synthCash(); }
}
// Libera o áudio no primeiro toque/clique na tela (navegadores bloqueiam som sem interação)
export function primeCashRegister() {
  try { const a = cashEl(); a.muted = true; a.play().then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; }); } catch { /* ignore */ }
}

function synthCash() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const t = ctx.currentTime;
    // "ka" mecânico: ruído curto filtrado
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 3);
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 2400;
    const ng = ctx.createGain(); ng.gain.value = 0.6;
    noise.connect(bp).connect(ng).connect(ctx.destination);
    noise.start(t);
    // "ching": dois sinos metálicos
    [[2637, 0.09], [3520, 0.12], [5274, 0.09]].forEach(([f, start]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle"; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + start);
      g.gain.linearRampToValueAtTime(0.35, t + start + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + start + 1.1);
      o.connect(g).connect(ctx.destination);
      o.start(t + start); o.stop(t + start + 1.2);
    });
    setTimeout(() => ctx.close(), 1600);
  } catch { /* sem áudio */ }
}

const SOUND_KEY = "drb_cash_sound";
export function useCashSound(): [boolean, () => void] {
  const [on, setOn] = useState(true);
  useEffect(() => { try { setOn(localStorage.getItem(SOUND_KEY) !== "0"); } catch { /* ignore */ } }, []);
  return [on, () => { try { localStorage.setItem(SOUND_KEY, on ? "0" : "1"); } catch { /* ignore */ } setOn(!on); if (!on) playCashRegister(); }];
}

export function SoundToggle() {
  const [on, toggle] = useCashSound();
  return (
    <button onClick={toggle} title={on ? "Som de caixa ligado" : "Som de caixa desligado"} className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-muted hover:text-ink">
      {on ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} <span className="hidden sm:inline">Som de caixa</span>
    </button>
  );
}

// Controles do som de vendas: Ativar/Desativar + Testar Som
export function SalesSoundControls() {
  const [on, toggle] = useCashSound();
  return (
    <div className="flex items-center gap-1.5 rounded-xl border border-line bg-panel/70 p-1 backdrop-blur">
      <button onClick={toggle} title="Ativar/Desativar Som de Vendas" className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition ${on ? "bg-ok/15 text-ok" : "text-muted hover:text-ink"}`}>
        {on ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} <span className="hidden sm:inline">{on ? "Som de Vendas: Ativo" : "Som de Vendas: Desativado"}</span>
      </button>
      <button onClick={() => { playCashRegister(); window.dispatchEvent(new CustomEvent("drb:sale", { detail: { message: "Teste de som: Venda aprovada R$ 150,00", test: true } })); }} className="flex h-8 items-center rounded-lg px-2.5 text-xs text-muted hover:bg-panel-2 hover:text-ink">Testar Som</button>
    </div>
  );
}
