"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Sparkles, Volume2, VolumeX, X, Globe, BellRing, BellOff, Loader2 } from "lucide-react";
import { apiFetch, useToast } from "./ui";
import { cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Turn = { role: "user" | "assistant"; text: string; web?: boolean };

// ---------- Fala: ElevenLabs (servidor) ou voz do navegador ----------
let currentAudio: HTMLAudioElement | null = null;
function stopSpeaking() {
  currentAudio?.pause();
  currentAudio = null;
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}
async function speak(text: string, onEnd?: () => void) {
  stopSpeaking();
  try {
    const res = await fetch("/api/secretary/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    if (res.status === 200) {
      const url = URL.createObjectURL(await res.blob());
      currentAudio = new Audio(url);
      currentAudio.onended = () => onEnd?.();
      await currentAudio.play();
      return;
    }
  } catch {
    /* usa voz do navegador */
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "pt-BR";
  const v = window.speechSynthesis.getVoices().find((x) => x.lang?.toLowerCase().startsWith("pt"));
  if (v) u.voice = v;
  u.onend = () => onEnd?.();
  window.speechSynthesis.speak(u);
}

// ---------- Escuta: Web Speech API ou gravação + transcrição no servidor ----------
function useListener(onText: (t: string) => void) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<any>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);

  const start = useCallback(async () => {
    stopSpeaking();
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SR) {
      const r = new SR();
      r.lang = "pt-BR";
      r.interimResults = false;
      r.maxAlternatives = 1;
      r.onresult = (e: any) => onText(e.results[0][0].transcript);
      r.onend = () => setListening(false);
      r.onerror = () => setListening(false);
      recRef.current = r;
      r.start();
      setListening(true);
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mr = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    mr.ondataavailable = (e) => chunks.push(e.data);
    mr.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      setListening(false);
      const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
      const res = await fetch("/api/secretary/transcribe", { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
      const d = await res.json().catch(() => ({}));
      if (d.text) onText(d.text);
    };
    mediaRef.current = mr;
    mr.start();
    setListening(true);
    setTimeout(() => mr.state === "recording" && mr.stop(), 12000);
  }, [onText]);

  const stop = useCallback(() => {
    recRef.current?.stop();
    if (mediaRef.current?.state === "recording") mediaRef.current.stop();
    setListening(false);
  }, []);
  return { listening, start, stop };
}

export function SecretaryBar() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [alerts, setAlerts] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const turnsRef = useRef<Turn[]>([]);
  const { toast, node } = useToast();
  turnsRef.current = turns;

  const ask = useCallback(async (q: string) => {
    if (!q.trim()) return;
    setOpen(true);
    setInput("");
    const history = turnsRef.current.map(({ role, text }) => ({ role, text }));
    setTurns((t) => [...t, { role: "user", text: q }]);
    setThinking(true);
    try {
      const r = await apiFetch<{ answer: string; web: boolean }>("/api/secretary/ask", { method: "POST", json: { question: q, history } });
      setTurns((t) => [...t, { role: "assistant", text: r.answer, web: r.web }]);
      if (voiceOn) {
        setSpeaking(true);
        speak(r.answer, () => setSpeaking(false));
      }
    } catch (e) {
      setTurns((t) => [...t, { role: "assistant", text: `⚠️ ${(e as Error).message}` }]);
    } finally {
      setThinking(false);
    }
  }, [voiceOn]);

  const { listening, start, stop } = useListener(ask);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [turns.length, thinking]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // Alertas por voz: novo lead / novo agendamento
  useEffect(() => { apiFetch<{ voiceAlerts: boolean }>("/api/prefs").then((p) => setAlerts(p.voiceAlerts)).catch(() => {}); }, []);
  useEffect(() => {
    if (!alerts) return;
    let after = new Date().toISOString();
    const t = setInterval(async () => {
      try {
        const list = await apiFetch<{ message: string; createdAt: string }[]>(`/api/alerts?after=${encodeURIComponent(after)}`);
        for (const a of list) {
          after = a.createdAt;
          toast(`🔔 ${a.message}`);
          await new Promise<void>((res) => speak(`Atenção: ${a.message}`, res));
        }
      } catch { /* silencioso */ }
    }, 20000);
    return () => clearInterval(t);
  }, [alerts, toast]);

  async function toggleAlerts() {
    const next = !alerts;
    setAlerts(next);
    try {
      await apiFetch("/api/prefs", { method: "POST", json: { voiceAlerts: next } });
      if (next) speak("Alertas por voz ativados. Vou avisar sobre novos leads e agendamentos.");
    } catch (e) {
      setAlerts(!next);
      toast((e as Error).message, "bad");
    }
  }

  return (
    <>
      {node}
      <div className="flex items-center gap-2">
        <button onClick={() => setOpen(true)} className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-panel/80 px-3 py-2 text-left text-sm text-muted transition hover:border-accent/50 md:w-[440px] md:flex-none">
          <Sparkles className="h-4 w-4 shrink-0 text-accent" />
          <span className="truncate">Pergunte ao Secretário: agenda, leads, clima, notícias…</span>
          <kbd className="ml-auto hidden rounded border border-line px-1.5 text-[10px] md:inline">Ctrl K</kbd>
        </button>
        <button onClick={() => (listening ? stop() : start())} title="Falar com o Secretário"
          className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition", listening ? "animate-pulse border-bad/60 bg-bad/20 text-bad" : "border-accent/40 bg-accent/10 text-accent hover:bg-accent/20")}>
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <button onClick={toggleAlerts} title="Alertas por Voz Ativos"
          className={cn("flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs transition", alerts ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted hover:text-ink")}>
          {alerts ? <BellRing className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          <span className="hidden lg:inline">Alertas por Voz {alerts ? "Ativos" : "Desligados"}</span>
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-[55] flex items-start justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div className="mt-10 flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-accent/30 bg-panel shadow-[0_0_60px_rgba(34,229,143,0.12)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <Sparkles className="h-4 w-4 text-accent" />
              <b className="text-sm">Secretário Executivo</b>
              <span className="text-xs text-muted">voz + pesquisa na web + dados do painel</span>
              <button onClick={() => { setVoiceOn(!voiceOn); stopSpeaking(); setSpeaking(false); }} className="ml-auto text-muted hover:text-accent" title={voiceOn ? "Desligar leitura em voz alta" : "Ligar leitura em voz alta"}>
                {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button onClick={() => setOpen(false)} className="text-muted hover:text-ink"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {!turns.length && (
                <div className="space-y-2 py-4 text-center text-sm text-muted">
                  <p>Fale ou digite um comando. Exemplos:</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {["Quais são meus compromissos de hoje?", "Quantos leads novos entraram hoje?", "Previsão do tempo para amanhã em São Paulo", "Principais notícias de hoje"].map((s) => (
                      <button key={s} onClick={() => ask(s)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-accent/50 hover:text-ink">{s}</button>
                    ))}
                  </div>
                </div>
              )}
              {turns.map((t, i) => (
                <div key={i} className={cn("flex", t.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm", t.role === "user" ? "rounded-br-sm bg-accent-2/25" : "rounded-bl-sm bg-panel-2")}>
                    {t.text}
                    {t.web && <div className="mt-1 flex items-center gap-1 text-[10px] text-accent"><Globe className="h-3 w-3" /> pesquisado na web</div>}
                  </div>
                </div>
              ))}
              {thinking && <div className="flex items-center gap-2 text-xs text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin text-accent" /> pensando…</div>}
              <div ref={endRef} />
            </div>
            <div className="flex items-center gap-2 border-t border-line p-3">
              <button onClick={() => (listening ? stop() : start())} className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border", listening ? "animate-pulse border-bad/60 bg-bad/20 text-bad" : "border-accent/40 bg-accent/10 text-accent")}>
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask(input)}
                placeholder={listening ? "Ouvindo…" : "Digite um comando ou pergunta"} className="flex-1 rounded-xl border border-line bg-bg/70 px-3 py-2.5 text-sm outline-none focus:border-accent/60" />
              {speaking && <button onClick={() => { stopSpeaking(); setSpeaking(false); }} className="rounded-xl border border-line px-3 py-2 text-xs text-muted hover:text-ink">Parar voz</button>}
              <button onClick={() => ask(input)} disabled={!input.trim() || thinking} className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-on-accent disabled:opacity-40"><Send className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
