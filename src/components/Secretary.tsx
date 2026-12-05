"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Send, Volume2, VolumeX, X, Globe, BellRing, BellOff, Loader2, Keyboard, Settings2, Zap, PhoneOff } from "lucide-react";
import { apiFetch, Input, Switch, useToast } from "./ui";
import { cn } from "@/lib/format";
import { AiFace, PortraitFace, type FaceLevels, type Mouth } from "./AiFace";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Turn = { role: "user" | "assistant"; text: string; web?: boolean; actions?: string[] };
type OrbState = "idle" | "listening" | "hearing" | "thinking" | "speaking";
type Prefs = { voiceAlerts: boolean; leads: boolean; leadName: boolean; agenda: boolean; wakeWord: string; voice: "elevenlabs" | "openai"; hasElevenLabs: boolean; hasOpenAI: boolean };

const ACTION_LABEL: Record<string, string> = {
  agendar_reuniao: "Reunião agendada", listar_agenda: "Agenda consultada", horarios_livres: "Horários livres", cancelar_evento: "Evento cancelado",
  enviar_email: "E-mail enviado", enviar_whatsapp: "WhatsApp enviado", buscar_leads: "Leads consultados", criar_lead: "Lead criado",
  mover_lead: "Lead movido", criar_link_pagamento: "Link de pagamento", resumo_financeiro: "Financeiro consultado",
};

// ================= Motor de voz: microfone contínuo + detecção de fala (VAD) + ChatGPT =================
// Toque no orb → ele fica ouvindo. Quando você para de falar, o áudio vai para a transcrição (OpenAI),
// a resposta do ChatGPT é falada (ElevenLabs ou voz do ChatGPT) e ele volta a ouvir sozinho.
class VoiceEngine {
  stream: MediaStream | null = null;
  ctx: AudioContext | null = null;
  analyser: AnalyserNode | null = null;
  recorder: MediaRecorder | null = null;
  chunks: Blob[] = [];
  mime = "";
  timer: ReturnType<typeof setInterval> | null = null;
  noise = 0.01;
  speechFrames = 0;
  silenceMs = 0;
  speaking = false; // usuário falando
  recStartedAt = 0;
  paused = true;
  playing: AudioBufferSourceNode | null = null;
  level = 0;
  outAnalyser: AnalyserNode | null = null;
  outLevel = 0; // volume da voz da IA (anima a boca do rosto)
  simulate = false; // voz tocando fora do WebAudio: o rosto simula a boca
  onUtterance: (blob: Blob, mime: string) => void = () => {};
  onSpeechStart: () => void = () => {};

  static supported() {
    return typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof (window as any).MediaRecorder !== "undefined";
  }

  // O AudioContext é criado NO TOQUE (antes de qualquer await), senão o navegador o deixa "suspenso" e a voz não sai
  static createContext(): AudioContext {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = new AC();
    ctx.resume().catch(() => {});
    try { // destrava o áudio no iPhone/Safari
      const b = ctx.createBuffer(1, 1, 22050);
      const s = ctx.createBufferSource();
      s.buffer = b; s.connect(ctx.destination); s.start(0);
    } catch { /* ignore */ }
    try { window.speechSynthesis?.speak(new SpeechSynthesisUtterance("")); } catch { /* ignore */ }
    return ctx;
  }

  async start(ctx: AudioContext) {
    this.ctx = ctx;
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (this.ctx.state !== "running") await this.ctx.resume().catch(() => {});
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    src.connect(this.analyser);
    this.outAnalyser = this.ctx.createAnalyser();
    this.outAnalyser.fftSize = 512;
    this.outAnalyser.connect(this.ctx.destination);
    this.mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((m) => (window as any).MediaRecorder.isTypeSupported?.(m)) ?? "";
    const buf = new Float32Array(this.analyser.fftSize);
    this.timer = setInterval(() => this.tick(buf), 50);
  }

  private rms(buf: Float32Array) {
    this.analyser!.getFloatTimeDomainData(buf as any);
    let s = 0;
    for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
    return Math.sqrt(s / buf.length);
  }

  private tick(buf: Float32Array) {
    if (!this.analyser) return;
    const r = this.rms(buf);
    this.level = r;
    if (this.outAnalyser) {
      const ob = new Float32Array(this.outAnalyser.fftSize);
      this.outAnalyser.getFloatTimeDomainData(ob as any);
      let so = 0;
      for (let i = 0; i < ob.length; i++) so += ob[i] * ob[i];
      this.outLevel = Math.sqrt(so / ob.length);
    }
    if (this.paused) return;
    const threshold = Math.max(0.018, this.noise * 3.2);
    if (!this.speaking) {
      if (r < threshold) this.noise = this.noise * 0.97 + r * 0.03; // aprende o ruído ambiente
      this.speechFrames = r > threshold ? this.speechFrames + 1 : 0;
      if (this.speechFrames >= 3) { // ~150 ms de voz
        this.speaking = true;
        this.silenceMs = 0;
        this.onSpeechStart();
      } else if (this.recorder && Date.now() - this.recStartedAt > 12000) {
        this.restartRecorder(); // descarta silêncio longo
      }
      return;
    }
    this.silenceMs = r < threshold * 0.75 ? this.silenceMs + 50 : 0;
    const long = Date.now() - this.recStartedAt > 30000;
    if (this.silenceMs >= 1100 || long) this.finishUtterance();
  }

  private newRecorder() {
    if (!this.stream) return;
    this.chunks = [];
    const rec = new MediaRecorder(this.stream, this.mime ? { mimeType: this.mime } : undefined);
    rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    rec.start(250);
    this.recorder = rec;
    this.recStartedAt = Date.now();
  }

  private restartRecorder() {
    const old = this.recorder;
    this.recorder = null;
    if (old && old.state !== "inactive") { old.ondataavailable = null; old.stop(); }
    this.newRecorder();
  }

  private finishUtterance() {
    this.speaking = false;
    this.speechFrames = 0;
    this.paused = true;
    const rec = this.recorder;
    this.recorder = null;
    if (!rec) return;
    rec.onstop = () => {
      const type = (rec.mimeType || this.mime || "audio/webm").split(";")[0];
      const blob = new Blob(this.chunks, { type });
      this.chunks = [];
      this.onUtterance(blob, type);
    };
    rec.stop();
  }

  listen() {
    this.stopPlayback();
    this.speaking = false;
    this.speechFrames = 0;
    this.paused = false;
    if (!this.recorder) this.newRecorder();
  }

  pauseListening() {
    this.paused = true;
    this.speaking = false;
    const rec = this.recorder;
    this.recorder = null;
    if (rec && rec.state !== "inactive") { rec.ondataavailable = null; rec.onstop = null; rec.stop(); }
  }

  async play(mp3: ArrayBuffer) {
    if (!this.ctx) throw new Error("sem áudio");
    if (this.ctx.state !== "running") await this.ctx.resume().catch(() => {});
    if (this.ctx.state !== "running") throw new Error("áudio suspenso");
    const audio = await this.ctx.decodeAudioData(mp3.slice(0));
    await new Promise<void>((resolve) => {
      const src = this.ctx!.createBufferSource();
      src.buffer = audio;
      src.connect(this.outAnalyser ?? this.ctx!.destination);
      let done = false;
      const finish = () => { if (done) return; done = true; if (this.playing === src) this.playing = null; resolve(); };
      src.onended = finish;
      setTimeout(finish, audio.duration * 1000 + 1500); // nunca fica travado em "respondendo"
      this.playing = src;
      src.start();
    });
  }

  stopPlayback() {
    try { this.playing?.stop(); } catch { /* ignore */ }
    this.playing = null;
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
  }

  stop() {
    this.pauseListening();
    this.stopPlayback();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.analyser = null;
  }
}

// Fala o texto: voz do servidor (ElevenLabs / ChatGPT) e, sem ela, a voz do navegador
async function speakWith(engine: VoiceEngine | null, text: string) {
  try {
    const res = await fetch("/api/secretary/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    if (res.status === 200) {
      const buf = await res.arrayBuffer();
      if (engine?.ctx) {
        try { return await engine.play(buf); } catch { /* tenta pelo elemento de áudio */ }
      }
      const url = URL.createObjectURL(new Blob([buf], { type: "audio/mpeg" }));
      const a = new Audio(url);
      if (engine) engine.simulate = true;
      const played = await new Promise<boolean>((resolve) => {
        a.onended = () => resolve(true); a.onerror = () => resolve(false);
        a.play().catch(() => resolve(false));
      });
      URL.revokeObjectURL(url);
      if (engine) engine.simulate = false;
      if (played) return;
    }
  } catch { /* usa a voz do navegador */ }
  if (engine) engine.simulate = true;
  await new Promise<void>((resolve) => {
    if (!("speechSynthesis" in window)) return resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "pt-BR";
    const v = window.speechSynthesis.getVoices().find((x) => x.lang?.toLowerCase().startsWith("pt"));
    if (v) u.voice = v;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    setTimeout(resolve, Math.min(60000, 2500 + text.length * 90)); // segurança
    window.speechSynthesis.speak(u);
  });
  if (engine) engine.simulate = false;
}

function Orb({ state, size = 64, level = 0 }: { state: OrbState; size?: number; level?: number }) {
  const scale = state === "hearing" ? 1 + Math.min(0.18, level * 4) : 1;
  return (
    <div className={cn("orb", state === "hearing" ? "listening" : state)} style={{ width: size, height: size, transform: `scale(${scale})`, transition: "transform 80ms linear" }}>
      {(state === "listening" || state === "hearing") && <span className="orb-ring" />}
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
  const [active, setActive] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [bubble, setBubble] = useState(false);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [level, setLevel] = useState(0);
  const engineRef = useRef<VoiceEngine | null>(null);
  const activeRef = useRef(false);
  const busyRef = useRef(false);
  const voiceOnRef = useRef(true);
  const turnsRef = useRef<Turn[]>([]);
  const prefsRef = useRef<Prefs | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const { toast, node } = useToast();
  turnsRef.current = turns;
  const stateRef = useRef<OrbState>("idle");
  stateRef.current = state;
  // Rosto realista (gerado pela IA ou foto enviada)
  const [avatar, setAvatar] = useState<{ status: "none" | "pending" | "ready" | "error"; url?: string; mouth?: Mouth; canGenerate?: boolean; error?: string }>({ status: "none" });
  const autoGen = useRef(false);
  const avatarAction = useCallback(async (json: Record<string, unknown>) => {
    try { setAvatar(await apiFetch<any>("/api/secretary/avatar", { method: "POST", json })); }
    catch (e) { setAvatar({ status: "error", error: (e as Error).message }); }
  }, []);
  useEffect(() => { apiFetch<any>("/api/secretary/avatar").then(setAvatar).catch(() => {}); }, []);
  useEffect(() => {
    if (avatar.status !== "pending") return;
    const t = setInterval(() => apiFetch<any>("/api/secretary/avatar").then(setAvatar).catch((e) => setAvatar({ status: "error", error: (e as Error).message })), 4000);
    return () => clearInterval(t);
  }, [avatar.status]);
  useEffect(() => { // na 1ª conversa, cria o rosto realista automaticamente
    if (active && avatar.status === "none" && avatar.canGenerate && !autoGen.current) { autoGen.current = true; avatarAction({ action: "generate" }); }
  }, [active, avatar.status, avatar.canGenerate, avatarAction]);
  function uploadAvatar(file?: File) {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => { setAvatar({ status: "pending" }); avatarAction({ action: "upload", dataUrl: r.result }); };
    r.readAsDataURL(file);
  }

  const getLevels = useCallback((): FaceLevels => {
    const e = engineRef.current;
    return { state: stateRef.current, mic: e?.level ?? 0, out: e?.outLevel ?? 0, simulate: Boolean(e?.simulate) || !e };
  }, []);
  prefsRef.current = prefs;
  voiceOnRef.current = voiceOn;

  const resume = useCallback(() => {
    busyRef.current = false;
    if (activeRef.current && engineRef.current) { engineRef.current.listen(); setState("listening"); }
    else setState("idle");
  }, []);

  // Pergunta (texto ou voz) → ChatGPT com ferramentas → fala a resposta → volta a ouvir
  const ask = useCallback(async (q: string) => {
    if (!q.trim()) return;
    busyRef.current = true;
    engineRef.current?.pauseListening();
    setBubble(true);
    setInput("");
    const history = turnsRef.current.map(({ role, text }) => ({ role, text }));
    setTurns((t) => [...t, { role: "user", text: q }]);
    setState("thinking");
    try {
      const r = await apiFetch<{ answer: string; web: boolean; actions: string[] }>("/api/secretary/ask", { method: "POST", json: { question: q, history } });
      setTurns((t) => [...t, { role: "assistant", text: r.answer, web: r.web, actions: r.actions }]);
      if (voiceOnRef.current) { setState("speaking"); await speakWith(engineRef.current, r.answer); }
    } catch (e) {
      const msg = (e as Error).message;
      setTurns((t) => [...t, { role: "assistant", text: `⚠️ ${msg}` }]);
      if (voiceOnRef.current && activeRef.current) { setState("speaking"); await speakWith(engineRef.current, "Tive um problema: " + msg.slice(0, 160)); }
    } finally {
      resume();
    }
  }, [resume]);

  const askRef = useRef(ask);
  askRef.current = ask;

  const onUtterance = useCallback(async (blob: Blob, mime: string) => {
    if (!activeRef.current) return;
    busyRef.current = true;
    setState("thinking");
    try {
      const res = await fetch("/api/secretary/transcribe", { method: "POST", headers: { "Content-Type": mime }, body: blob });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Falha na transcrição.");
      let said = String(data.text ?? "").trim();
      // Com o orb tocado a conversa já está ativa: responde a TUDO que você falar.
      // A palavra de ativação (se existir) só é retirada da frase, nunca bloqueia a resposta.
      const wake = prefsRef.current?.wakeWord?.trim();
      if (said && wake) {
        const norm = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const i = norm(said).indexOf(norm(wake));
        if (i !== -1 && i < 8) said = said.slice(i + wake.length).replace(/^[\s,.:!?-]+/, "") || said;
      }
      if (said.length < 2) return resume();
      await askRef.current(said);
    } catch (e) {
      const msg = (e as Error).message;
      toast(msg, "bad");
      if (/configure|chave|api key/i.test(msg)) { // sem chave: não adianta continuar ouvindo
        activeRef.current = false;
        setActive(false);
        engineRef.current?.stop();
        engineRef.current = null;
        busyRef.current = false;
        setState("idle");
        return;
      }
      resume();
    }
  }, [resume, toast]);

  async function startSession() {
    if (!VoiceEngine.supported()) { toast("Este navegador não permite gravar áudio. Use Chrome, Edge ou Safari atualizados.", "bad"); return; }
    const ctx = VoiceEngine.createContext(); // precisa ser no toque, antes do await
    const eng = new VoiceEngine();
    eng.onUtterance = (b, m) => onUtterance(b, m);
    eng.onSpeechStart = () => setState("hearing");
    try {
      await eng.start(ctx);
    } catch {
      toast("Permita o uso do microfone para conversar por voz (ícone de cadeado na barra de endereço).", "bad");
      return;
    }
    engineRef.current = eng;
    activeRef.current = true;
    setActive(true);
    setBubble(true);
    eng.listen();
    setState("listening");
  }

  function endSession() {
    activeRef.current = false;
    setActive(false);
    engineRef.current?.stop();
    engineRef.current = null;
    busyRef.current = false;
    setState("idle");
  }

  function onOrbTap() {
    if (!active) return startSession();
    if (state === "speaking") { engineRef.current?.stopPlayback(); return; } // interrompe a fala e volta a ouvir
    endSession();
  }

  useEffect(() => () => { engineRef.current?.stop(); }, []);
  // Nível do microfone (anima o orb)
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setLevel(engineRef.current?.level ?? 0), 90);
    return () => clearInterval(t);
  }, [active]);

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
          if (kind === "pagamento") continue; // o "ka-ching" já avisa
          if (kind === "lead" && !p.leads) continue;
          if (kind === "agenda" && !p.agenda) continue;
          const spoken = kind === "lead" && !p.leadName ? a.message.split(":")[0] : a.message;
          toast(`🔔 ${spoken}`);
          if (!busyRef.current) {
            busyRef.current = true;
            engineRef.current?.pauseListening();
            setState("speaking");
            await speakWith(engineRef.current, `Atenção: ${spoken}`);
            resume();
          }
        }
      } catch { /* silencioso */ }
    }, 20000);
    return () => clearInterval(t);
  }, [prefs?.voiceAlerts, toast, resume]);

  async function savePrefs(patch: Partial<Prefs>) {
    const next = { ...prefs!, ...patch };
    setPrefs(next);
    try {
      await apiFetch("/api/prefs", { method: "POST", json: patch });
      if (patch.voiceAlerts === true) speakWith(engineRef.current, "Alertas por voz ativados.");
    } catch (e) { toast((e as Error).message, "bad"); }
  }

  const last = turns.slice(-2);
  const hint = !active ? "Toque no orb para conversar" : state === "hearing" ? "Ouvindo você…" : state === "listening" ? "Pode falar, estou ouvindo" : state === "thinking" ? "Pensando…" : state === "speaking" ? "Respondendo… (toque no orb para interromper)" : "Pronto";

  return (
    <>
      {node}
      {/* Orb flutuante: conversa por voz contínua com o ChatGPT */}
      <div className="fixed bottom-4 right-4 z-[56] flex flex-col items-end gap-2 md:bottom-6 md:right-6">
        {bubble && (
          <div className={cn("glass-strong rounded-2xl p-3 shadow-2xl", active ? "ai-face-card w-[min(92vw,364px)]" : "w-[min(90vw,360px)]")}>
            {active && (
              <div className="relative mb-2 overflow-hidden rounded-xl border border-cyan-400/30 shadow-[0_0_40px_rgba(56,220,255,0.25)]">
                {avatar.status === "ready" && avatar.url && avatar.mouth
                  ? <PortraitFace src={avatar.url} mouth={avatar.mouth} getLevels={getLevels} width={338} height={290} />
                  : <AiFace getLevels={getLevels} width={338} height={290} />}
                {avatar.status === "pending" && <div className="pointer-events-none absolute right-3 top-2.5 flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-cyan-200"><Loader2 className="h-3 w-3 animate-spin" /> criando rosto realista…</div>}
                <div className="pointer-events-none absolute left-3 top-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-cyan-200">
                  <span className={cn("h-2 w-2 rounded-full", state === "speaking" ? "bg-cyan-300" : state === "hearing" ? "animate-pulse bg-emerald-400" : "bg-cyan-500")} />
                  Secretária IA · ao vivo
                </div>
                {last.length > 0 && (
                  <div className="pointer-events-none absolute inset-x-2 bottom-2 rounded-lg bg-black/55 px-2.5 py-1.5 text-center text-[12px] leading-snug text-white backdrop-blur-sm">
                    {state === "thinking" ? "…" : (last[last.length - 1].text.length > 140 ? last[last.length - 1].text.slice(0, 140) + "…" : last[last.length - 1].text)}
                  </div>
                )}
              </div>
            )}
            <div className="mb-2 flex items-center gap-2 text-[11px] text-muted">
              <span className={cn("h-1.5 w-1.5 rounded-full", active ? (state === "hearing" ? "pulse-dot bg-accent" : "bg-accent") : "bg-muted")} />
              <span className="truncate">{hint}</span>
              <div className="ml-auto flex items-center gap-2">
                <button onClick={() => { setVoiceOn(!voiceOn); engineRef.current?.stopPlayback(); }} className="hover:text-ink" title={voiceOn ? "Silenciar respostas" : "Ler respostas em voz alta"}>{voiceOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}</button>
                <button onClick={() => setPanel(true)} className="hover:text-ink" title="Digitar (Ctrl+K)"><Keyboard className="h-3.5 w-3.5" /></button>
                <button onClick={() => setPrefsOpen(!prefsOpen)} className={cn("hover:text-ink", prefsOpen && "text-accent")} title="Alertas e voz"><Settings2 className="h-3.5 w-3.5" /></button>
                <button onClick={() => { setBubble(false); setPrefsOpen(false); }} className="hover:text-ink" title="Fechar"><X className="h-3.5 w-3.5" /></button>
              </div>
            </div>

            {prefsOpen && prefs && (
              <div className="mb-2 space-y-2 rounded-xl border border-line bg-bg/50 p-2.5">
                <PrefRow label={<span className="flex items-center gap-1.5">{prefs.voiceAlerts ? <BellRing className="h-3.5 w-3.5 text-accent" /> : <BellOff className="h-3.5 w-3.5" />} Alertas por voz</span>} checked={prefs.voiceAlerts} onChange={(v) => savePrefs({ voiceAlerts: v })} />
                <div className={cn("space-y-2", !prefs.voiceAlerts && "pointer-events-none opacity-50")}>
                  <PrefRow label="Anunciar novos leads" checked={prefs.leads} onChange={(v) => savePrefs({ leads: v })} />
                  <PrefRow label="Falar o nome do lead" checked={prefs.leadName} onChange={(v) => savePrefs({ leadName: v })} />
                  <PrefRow label="Anunciar agendamentos" checked={prefs.agenda} onChange={(v) => savePrefs({ agenda: v })} />
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-line pt-2 text-sm">
                  <span>Voz</span>
                  <select value={prefs.voice} onChange={(e) => savePrefs({ voice: e.target.value as Prefs["voice"] })} className="rounded-lg border border-line bg-panel px-2 py-1 text-xs">
                    <option value="elevenlabs">ElevenLabs{prefs.hasElevenLabs ? "" : " (não configurado)"}</option>
                    <option value="openai">Voz do ChatGPT</option>
                  </select>
                </div>
                <div>
                  <div className="mb-1 text-[11px] uppercase tracking-wide text-muted">Nome da assistente (opcional – não precisa falar)</div>
                  <Input defaultValue={prefs.wakeWord} placeholder="deixe vazio para responder a tudo" className="py-1.5 text-xs" onBlur={(e) => e.target.value !== prefs.wakeWord && savePrefs({ wakeWord: e.target.value })} />
                </div>
                <div className="border-t border-line pt-2">
                  <div className="mb-1 text-[11px] uppercase tracking-wide text-muted">Rosto da assistente</div>
                  <div className="flex flex-wrap gap-1.5">
                    <button onClick={() => avatarAction({ action: "generate" })} disabled={avatar.status === "pending"} className="rounded-lg border border-line px-2 py-1 text-xs hover:border-accent/50 disabled:opacity-50">{avatar.status === "pending" ? "Criando…" : "✨ Gerar novo rosto com IA"}</button>
                    <label className="cursor-pointer rounded-lg border border-line px-2 py-1 text-xs hover:border-accent/50">📷 Enviar foto<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => uploadAvatar(e.target.files?.[0])} /></label>
                    {avatar.status === "ready" && <button onClick={() => avatarAction({ action: "reset" })} className="rounded-lg border border-line px-2 py-1 text-xs hover:border-accent/50">Usar rosto desenhado</button>}
                  </div>
                  {avatar.status === "error" && <p className="mt-1 text-[11px] text-warn">{avatar.error}</p>}
                </div>
                {!prefs.hasOpenAI && <p className="text-[11px] text-warn">Cadastre a chave da OpenAI em Configurações de IA para a conversa por voz.</p>}
              </div>
            )}

            <div className={cn("max-h-60 space-y-1.5 overflow-y-auto text-sm", active && "hidden")}>
              {!last.length && <p className="text-muted">Toque no orb e fale naturalmente: “agende uma reunião com o Dr. Paulo amanhã às 15h”, “mande um e-mail para…”, “quantos leads entraram hoje?”.</p>}
              {last.map((t, i) => (
                <div key={i} className={t.role === "user" ? "text-muted" : ""}>
                  {t.role === "user" ? "🗣️ " : "✨ "}{t.text}
                  {!!t.actions?.length && <div className="mt-1 flex flex-wrap gap-1">{[...new Set(t.actions)].map((a) => <span key={a} className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] text-accent"><Zap className="h-2.5 w-2.5" />{ACTION_LABEL[a] ?? a}</span>)}</div>}
                </div>
              ))}
              {state === "thinking" && <Loader2 className="h-4 w-4 animate-spin text-accent" />}
            </div>
            {active && (
              <button onClick={endSession} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-bad/30 py-1.5 text-xs text-bad hover:bg-bad/10"><PhoneOff className="h-3.5 w-3.5" /> Encerrar conversa por voz</button>
            )}
          </div>
        )}
        <button onClick={onOrbTap} aria-label={active ? "Conversa por voz ativa" : "Conversar por voz"} title={active ? "Conversa ativa — toque para encerrar (ou para interromper a fala)" : "Toque para conversar por voz com a IA"} className="relative rounded-full">
          {/* Botão flutuante da IA no estilo WhatsApp (verde) */}
          <span className={cn("ia-fab", active && "ia-live")} style={active ? { transform: `scale(${1 + Math.min(0.18, level * 4)})` } : undefined}>
            <svg viewBox="0 0 32 32" className="h-8 w-8" fill="currentColor"><path d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 7L3 29l6.4-2c2 1.1 4.3 1.7 6.6 1.7 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.4c-2.1 0-4.1-.6-5.9-1.6l-.4-.3-3.8 1.2 1.2-3.7-.3-.4c-1.2-1.8-1.8-3.8-1.8-5.9 0-5.9 4.9-10.6 11-10.6s11 4.8 11 10.6-4.9 10.7-11 10.7z" /><text x="16" y="19.6" textAnchor="middle" fontSize="9.5" fontWeight="800" fontFamily="system-ui, sans-serif">IA</text></svg>
          </span>
          {active && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-white px-2 py-px text-[10px] font-extrabold text-[#128c7e] shadow">{state === "speaking" ? "falando" : state === "thinking" ? "pensando" : "ouvindo"}</span>}
        </button>
      </div>

      {/* Conversa completa por texto (opcional) */}
      {panel && (
        <div className="fixed inset-0 z-[57] flex items-start justify-center bg-black/50 p-3 backdrop-blur-sm md:p-4" onClick={() => setPanel(false)}>
          <div className="glass-strong mt-6 flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl shadow-2xl md:mt-10" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Orb state={state} size={28} />
              <b className="text-sm">Secretária IA</b>
              <span className="hidden text-xs text-muted sm:inline">ChatGPT + web + ações no painel</span>
              <button onClick={() => { setVoiceOn(!voiceOn); engineRef.current?.stopPlayback(); }} className="ml-auto text-muted hover:text-accent">{voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button>
              <button onClick={() => setPanel(false)} className="text-muted hover:text-ink"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {!turns.length && (
                <div className="space-y-2 py-4 text-center text-sm text-muted">
                  <p>Peça qualquer coisa. Exemplos:</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {["Quais são meus compromissos de amanhã?", "Agende uma reunião de 30 min sexta às 10h com Google Meet", "Quantos leads novos entraram hoje?", "Quanto vendi este mês?"].map((s) => (
                      <button key={s} onClick={() => ask(s)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-accent/50 hover:text-ink">{s}</button>
                    ))}
                  </div>
                </div>
              )}
              {turns.map((t, i) => (
                <div key={i} className={cn("flex", t.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm", t.role === "user" ? "rounded-br-sm bg-accent-2/20" : "rounded-bl-sm bg-panel-2")}>
                    {t.text}
                    {(t.web || !!t.actions?.length) && (
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-accent">
                        {t.web && <span className="flex items-center gap-1"><Globe className="h-3 w-3" /> pesquisado na web</span>}
                        {[...new Set(t.actions ?? [])].map((a) => <span key={a} className="flex items-center gap-1"><Zap className="h-3 w-3" />{ACTION_LABEL[a] ?? a}</span>)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {state === "thinking" && <div className="flex items-center gap-2 text-xs text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin text-accent" /> pensando…</div>}
              <div ref={endRef} />
            </div>
            <div className="flex items-center gap-2 border-t border-line p-3">
              <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask(input)}
                placeholder="Digite um comando ou pergunta" className="min-w-0 flex-1 rounded-xl border border-line bg-bg/70 px-3 py-2.5 text-sm outline-none focus:border-accent/60" />
              <button onClick={() => ask(input)} disabled={!input.trim() || state === "thinking"} className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-on-accent disabled:opacity-40"><Send className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function PrefRow({ label, checked, onChange }: { label: React.ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span>{label}</span>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}
