"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Send, Sparkles, Volume2, VolumeX, X, Globe, BellRing, BellOff, Loader2, Mic } from "lucide-react";
import { apiFetch, Input, Switch, useToast } from "./ui";
import { cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Turn = { role: "user" | "assistant"; text: string; web?: boolean };
type OrbState = "idle" | "listening" | "thinking" | "speaking";
type Prefs = { voiceAlerts: boolean; leads: boolean; leadName: boolean; agenda: boolean; wakeWord: string };

// ---------- Fala: ElevenLabs (servidor) ou voz do navegador ----------
let currentAudio: HTMLAudioElement | null = null;
function stopSpeaking() {
  currentAudio?.pause();
  currentAudio = null;
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}
async function speak(text: string): Promise<void> {
  stopSpeaking();
  try {
    const res = await fetch("/api/secretary/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    if (res.status === 200) {
      const url = URL.createObjectURL(await res.blob());
      currentAudio = new Audio(url);
      await new Promise<void>((resolve) => {
        currentAudio!.onended = () => resolve();
        currentAudio!.onerror = () => resolve();
        currentAudio!.play().catch(() => resolve());
      });
      return;
    }
  } catch {
    /* usa voz do navegador */
  }
  await new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "pt-BR";
    const v = window.speechSynthesis.getVoices().find((x) => x.lang?.toLowerCase().startsWith("pt"));
    if (v) u.voice = v;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  });
}

function Orb({ state, size = 64 }: { state: OrbState; size?: number }) {
  return (
    <div className={cn("orb", state)} style={{ width: size, height: size }}>
      {state === "listening" && <span className="orb-ring" />}
      <div className="orb-core">
        <div className="orb-swirl" />
        <div className="orb-swirl b" />
        <div className="orb-gloss" />
      </div>
    </div>
  );
}

export function SecretaryBar() {
  const [panel, setPanel] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [state, setState] = useState<OrbState>("idle");
  const [voiceOn, setVoiceOn] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [bubble, setBubble] = useState(false);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [supported, setSupported] = useState(true);
  const recRef = useRef<any>(null);
  const handsFreeRef = useRef(false);
  const busyRef = useRef(false);
  const turnsRef = useRef<Turn[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const prefsRef = useRef<Prefs | null>(null);
  const askRef = useRef<(q: string) => void>(() => {});
  const { toast, node } = useToast();
  turnsRef.current = turns;
  prefsRef.current = prefs;

  // ---------- Reconhecimento contínuo (mãos livres) ----------
  const startRecognition = useCallback(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setSupported(false); return false; }
    if (recRef.current) return true;
    const r = new SR();
    r.lang = "pt-BR";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e: any) => {
      const res = e.results[e.results.length - 1];
      if (!res?.isFinal) return;
      let said = String(res[0].transcript || "").trim();
      const wake = prefsRef.current?.wakeWord?.trim().toLowerCase();
      if (wake) {
        const i = said.toLowerCase().indexOf(wake);
        if (i === -1) return; // só responde quando chamado pela palavra de ativação
        said = said.slice(i + wake.length).replace(/^[\s,.:!?-]+/, "");
        if (!said) return;
      }
      if (said.length > 1) askRef.current(said);
    };
    r.onend = () => {
      recRef.current = null;
      if (handsFreeRef.current && !busyRef.current) setTimeout(() => handsFreeRef.current && !busyRef.current && startRecognition(), 300);
      else if (!busyRef.current) setState("idle");
    };
    r.onerror = (e: any) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        handsFreeRef.current = false;
        setHandsFree(false);
        toast("Permita o uso do microfone para conversar por voz.", "bad");
      }
    };
    try {
      r.start();
      recRef.current = r;
      setState("listening");
      return true;
    } catch {
      return false;
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const stopRecognition = useCallback(() => {
    const r = recRef.current;
    recRef.current = null;
    try { r?.abort(); } catch { /* ignore */ }
  }, []);

  const ask = useCallback(async (q: string) => {
    if (!q.trim() || busyRef.current) return;
    busyRef.current = true;
    stopRecognition();
    setBubble(true);
    setInput("");
    const history = turnsRef.current.map(({ role, text }) => ({ role, text }));
    setTurns((t) => [...t, { role: "user", text: q }]);
    setState("thinking");
    try {
      const r = await apiFetch<{ answer: string; web: boolean }>("/api/secretary/ask", { method: "POST", json: { question: q, history } });
      setTurns((t) => [...t, { role: "assistant", text: r.answer, web: r.web }]);
      if (voiceOn) {
        setState("speaking");
        await speak(r.answer);
      }
    } catch (e) {
      setTurns((t) => [...t, { role: "assistant", text: `⚠️ ${(e as Error).message}` }]);
    } finally {
      busyRef.current = false;
      if (handsFreeRef.current) startRecognition();
      else setState("idle");
    }
  }, [voiceOn, startRecognition, stopRecognition]);

  askRef.current = ask;

  function toggleHandsFree() {
    const next = !handsFree;
    handsFreeRef.current = next;
    setHandsFree(next);
    try { localStorage.setItem("secretary_handsfree", next ? "1" : "0"); } catch { /* ignore */ }
    if (next) {
      stopSpeaking();
      setBubble(true);
      if (!startRecognition()) toast("Seu navegador não suporta conversa por voz contínua. Use o Chrome ou o Edge.", "bad");
    } else {
      stopRecognition();
      stopSpeaking();
      setState("idle");
    }
  }

  // Liga sozinho se estava ligado na última visita
  useEffect(() => {
    let saved = false;
    try { saved = localStorage.getItem("secretary_handsfree") === "1"; } catch { /* ignore */ }
    if (saved) {
      handsFreeRef.current = true;
      setHandsFree(true);
      setTimeout(() => startRecognition(), 800);
    }
    return () => { handsFreeRef.current = false; stopRecognition(); };
  }, [startRecognition, stopRecognition]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [turns.length, state]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPanel((o) => !o); }
      if (e.key === "Escape") { setPanel(false); setPrefsOpen(false); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // ---------- Alertas por voz ----------
  useEffect(() => { apiFetch<Prefs>("/api/prefs").then(setPrefs).catch(() => {}); }, []);
  useEffect(() => {
    if (!prefs?.voiceAlerts) return;
    let after = new Date().toISOString();
    const t = setInterval(async () => {
      try {
        const list = await apiFetch<{ message: string; module: string; createdAt: string }[]>(`/api/alerts?after=${encodeURIComponent(after)}`);
        for (const a of list) {
          after = a.createdAt;
          const p = prefsRef.current!;
          const kind = a.module.split(":")[1] ?? "geral";
          if (kind === "lead" && !p.leads) continue;
          if (kind === "agenda" && !p.agenda) continue;
          const spoken = kind === "lead" && !p.leadName ? a.message.split(":")[0] : a.message;
          toast(`🔔 ${spoken}`);
          if (!busyRef.current) {
            busyRef.current = true;
            stopRecognition();
            setState("speaking");
            await speak(`Atenção: ${spoken}`);
            busyRef.current = false;
            if (handsFreeRef.current) startRecognition(); else setState("idle");
          }
        }
      } catch { /* silencioso */ }
    }, 20000);
    return () => clearInterval(t);
  }, [prefs?.voiceAlerts, toast, startRecognition, stopRecognition]);

  async function savePrefs(patch: Partial<Prefs>) {
    const next = { ...prefs!, ...patch };
    setPrefs(next);
    try {
      await apiFetch("/api/prefs", { method: "POST", json: patch });
      if (patch.voiceAlerts === true) speak("Alertas por voz ativados.");
    } catch (e) { toast((e as Error).message, "bad"); }
  }

  const last = turns.slice(-2);
  const hint = state === "listening" ? (prefs?.wakeWord ? `Diga "${prefs.wakeWord}" e o seu pedido…` : "Ouvindo… pode falar") : state === "thinking" ? "Pensando…" : state === "speaking" ? "Falando…" : handsFree ? "Pronto" : "Toque para conversar";

  return (
    <>
      {node}
      {/* Barra superior: comando por texto + alertas */}
      <div className="flex w-full items-center gap-2 md:w-auto">
        <button onClick={() => setPanel(true)} className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-panel/80 px-3 py-2 text-left text-sm text-muted transition hover:border-accent/50 md:w-[420px] md:flex-none">
          <Sparkles className="h-4 w-4 shrink-0 text-accent" />
          <span className="truncate">Pergunte ao Secretário: agenda, leads, clima, notícias…</span>
          <kbd className="ml-auto hidden rounded border border-line px-1.5 text-[10px] md:inline">Ctrl K</kbd>
        </button>
        <div className="relative">
          <button onClick={() => setPrefsOpen(!prefsOpen)} title="Alertas por voz"
            className={cn("flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs transition", prefs?.voiceAlerts ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted hover:text-ink")}>
            {prefs?.voiceAlerts ? <BellRing className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            <span className="hidden lg:inline">Alertas por Voz {prefs?.voiceAlerts ? "Ativos" : "Desligados"}</span>
          </button>
          {prefsOpen && prefs && (
            <div className="absolute right-0 top-12 z-[60] w-72 space-y-2 rounded-xl border border-line bg-panel p-3 shadow-2xl">
              <PrefRow label="Alertas por Voz Ativos" checked={prefs.voiceAlerts} onChange={(v) => savePrefs({ voiceAlerts: v })} />
              <div className={cn("space-y-2", !prefs.voiceAlerts && "pointer-events-none opacity-50")}>
                <PrefRow label="Anunciar novos leads" checked={prefs.leads} onChange={(v) => savePrefs({ leads: v })} />
                <PrefRow label="Falar o nome do lead" checked={prefs.leadName} onChange={(v) => savePrefs({ leadName: v })} />
                <PrefRow label="Anunciar agendamentos" checked={prefs.agenda} onChange={(v) => savePrefs({ agenda: v })} />
              </div>
              <div className="border-t border-line pt-2">
                <div className="mb-1 text-[11px] uppercase tracking-wide text-muted">Palavra de ativação (opcional)</div>
                <Input defaultValue={prefs.wakeWord} placeholder="ex.: Secretária" className="py-1.5"
                  onBlur={(e) => e.target.value !== prefs.wakeWord && savePrefs({ wakeWord: e.target.value })} />
                <p className="mt-1 text-[10px] text-muted">Com palavra definida, no modo mãos-livres ela só responde quando for chamada.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Orb flutuante (mãos-livres) */}
      <div className="fixed bottom-4 right-4 z-[56] flex flex-col items-end gap-2 md:bottom-6 md:right-6">
        {bubble && (handsFree || turns.length > 0) && (
          <div className="w-[min(88vw,340px)] rounded-2xl border border-line bg-panel/95 p-3 shadow-2xl backdrop-blur">
            <div className="mb-1 flex items-center gap-2 text-[11px] text-muted">
              <span className={cn("h-1.5 w-1.5 rounded-full", state === "listening" ? "pulse-dot bg-accent" : "bg-muted")} /> {hint}
              <button onClick={() => { setVoiceOn(!voiceOn); stopSpeaking(); }} className="ml-auto hover:text-ink" title={voiceOn ? "Silenciar respostas" : "Ler respostas em voz alta"}>{voiceOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}</button>
              <button onClick={() => setPanel(true)} className="hover:text-ink" title="Abrir conversa completa"><Sparkles className="h-3.5 w-3.5" /></button>
              <button onClick={() => setBubble(false)} className="hover:text-ink"><X className="h-3.5 w-3.5" /></button>
            </div>
            <div className="max-h-56 space-y-1.5 overflow-y-auto text-sm">
              {!last.length && <p className="text-muted">{supported ? "Fale naturalmente: “quais meus compromissos de hoje?”, “previsão do tempo amanhã”…" : "Seu navegador não suporta voz contínua. Use Chrome ou Edge."}</p>}
              {last.map((t, i) => <p key={i} className={t.role === "user" ? "text-muted" : ""}>{t.role === "user" ? "🗣️ " : "✨ "}{t.text}</p>)}
              {state === "thinking" && <Loader2 className="h-4 w-4 animate-spin text-accent" />}
            </div>
          </div>
        )}
        <button onClick={toggleHandsFree} aria-label={handsFree ? "Desligar conversa por voz" : "Ligar conversa por voz"} title={handsFree ? "Mãos-livres LIGADO — toque para desligar" : "Toque para conversar por voz (mãos-livres)"} className="relative rounded-full">
          <Orb state={handsFree || state !== "idle" ? state : "idle"} size={64} />
          {!handsFree && <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-line bg-panel text-accent"><Mic className="h-3 w-3" /></span>}
        </button>
      </div>

      {/* Painel completo (texto) */}
      {panel && (
        <div className="fixed inset-0 z-[57] flex items-start justify-center bg-black/50 p-3 backdrop-blur-sm md:p-4" onClick={() => setPanel(false)}>
          <div className="mt-6 flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-accent/30 bg-panel shadow-2xl md:mt-10" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Orb state={state} size={28} />
              <b className="text-sm">Secretário Executivo</b>
              <span className="hidden text-xs text-muted sm:inline">voz + pesquisa na web + dados do painel</span>
              <button onClick={() => { setVoiceOn(!voiceOn); stopSpeaking(); }} className="ml-auto text-muted hover:text-accent">{voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button>
              <button onClick={() => setPanel(false)} className="text-muted hover:text-ink"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {!turns.length && (
                <div className="space-y-2 py-4 text-center text-sm text-muted">
                  <p>Digite ou toque no orb para falar. Exemplos:</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {["Quais são meus compromissos de hoje?", "Quantos leads novos entraram hoje?", "Previsão do tempo para amanhã em São Paulo", "Principais notícias de hoje"].map((s) => (
                      <button key={s} onClick={() => ask(s)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-accent/50 hover:text-ink">{s}</button>
                    ))}
                  </div>
                </div>
              )}
              {turns.map((t, i) => (
                <div key={i} className={cn("flex", t.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm", t.role === "user" ? "rounded-br-sm bg-accent-2/20" : "rounded-bl-sm bg-panel-2")}>
                    {t.text}
                    {t.web && <div className="mt-1 flex items-center gap-1 text-[10px] text-accent"><Globe className="h-3 w-3" /> pesquisado na web</div>}
                  </div>
                </div>
              ))}
              {state === "thinking" && <div className="flex items-center gap-2 text-xs text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin text-accent" /> pensando…</div>}
              <div ref={endRef} />
            </div>
            <div className="flex items-center gap-2 border-t border-line p-3">
              <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask(input)}
                placeholder="Digite um comando ou pergunta" className="min-w-0 flex-1 rounded-xl border border-line bg-bg/70 px-3 py-2.5 text-sm outline-none focus:border-accent/60" />
              {state === "speaking" && <button onClick={() => stopSpeaking()} className="rounded-xl border border-line px-3 py-2 text-xs text-muted hover:text-ink">Parar voz</button>}
              <button onClick={() => ask(input)} disabled={!input.trim() || state === "thinking"} className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-on-accent disabled:opacity-40"><Send className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function PrefRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span>{label}</span>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}
