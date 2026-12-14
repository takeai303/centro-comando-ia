"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Send, Volume2, VolumeX, X, Globe, BellRing, BellOff, Loader2, Keyboard, Settings2, Zap, PhoneOff } from "lucide-react";
import { apiFetch, Input, Switch, useToast } from "./ui";
import { cn } from "@/lib/format";
import { type FaceLevels } from "./AiFace";
import { BrainHologram } from "./BrainHologram";
import { useRouter } from "next/navigation";
import { alfredGreeting, guessTratamento, tratamentoWord, type Tratamento } from "@/lib/honorific";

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
  peak = 0; // volume mais alto da fala atual (o fim da fala é medido em relação a ele)
  zeroMs = 0;
  dead = false; // medidor do microfone mudo (acontece em alguns iPhones): passa para "toque para enviar"
  onUtterance: (blob: Blob, mime: string) => void = () => {};
  onSpeechStart: () => void = () => {};
  onDead: () => void = () => {};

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
    // iPhone: o áudio criado antes do microfone pode ficar "interrompido" e o medidor não escuta nada → cria outro
    if (this.ctx.state !== "running") {
      try {
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        const fresh: AudioContext = new AC();
        await fresh.resume().catch(() => {});
        if (fresh.state === "running") { this.ctx.close().catch(() => {}); this.ctx = fresh; } else fresh.close().catch(() => {});
      } catch { /* segue com o atual */ }
    }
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
    // Microfone gravando mas o medidor sempre em zero (iPhone): grava direto e envia quando você tocar no Alfred
    if (!this.dead) {
      this.zeroMs = r < 1e-6 ? this.zeroMs + 50 : 0;
      if (this.zeroMs >= 2500) { this.dead = true; this.speaking = true; this.onDead(); }
    }
    if (this.dead) {
      if (this.recorder && Date.now() - this.recStartedAt > 20000) this.finishUtterance();
      return;
    }
    // Limite adaptável: celulares com cancelamento de ruído captam a voz bem mais baixa
    const threshold = Math.max(0.006, this.noise * 2.6);
    if (!this.speaking) {
      if (r < threshold) this.noise = this.noise * 0.97 + r * 0.03; // aprende o ruído ambiente
      this.speechFrames = r > threshold ? this.speechFrames + 1 : 0;
      if (this.speechFrames >= 3) { // ~150 ms de voz
        this.speaking = true;
        this.silenceMs = 0;
        this.peak = r;
        this.onSpeechStart();
      } else if (this.recorder && Date.now() - this.recStartedAt > 12000) {
        this.restartRecorder(); // descarta silêncio longo
      }
      return;
    }
    this.peak = Math.max(this.peak * 0.999, r);
    // fim da fala: volume caiu bem abaixo do pico da sua voz (funciona mesmo com ruído de fundo)
    const quiet = Math.max(threshold * 0.8, this.peak * 0.22);
    this.silenceMs = r < quiet ? this.silenceMs + 50 : 0;
    const long = Date.now() - this.recStartedAt > 20000;
    if (this.silenceMs >= 900 || long) this.finishUtterance();
  }

  // Toque no Alfred enquanto fala: envia agora o que já foi dito (sem esperar o silêncio)
  sendNow() {
    if (this.paused || !this.recorder || Date.now() - this.recStartedAt < 500) return false;
    this.finishUtterance();
    return true;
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
    this.speaking = this.dead; // sem medidor: já começa gravando
    this.peak = 0;
    this.silenceMs = 0;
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

export function SecretaryBar({ userName = "" }: { userName?: string }) {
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
  const router = useRouter();
  const [trat, setTrat] = useState<Tratamento>(() => guessTratamento(userName));
  const tratRef = useRef<Tratamento>(trat);
  tratRef.current = trat;
  const [greeting, setGreeting] = useState("");
  const [holoSize, setHoloSize] = useState(132);
  const [manual, setManual] = useState(false); // medidor do microfone mudo: toque no Alfred para enviar

  useEffect(() => {
    try { const v = localStorage.getItem("alfred-trat"); if (v === "patrao" || v === "patroa") setTrat(v); } catch { /* */ }
    const fit = () => setHoloSize(window.innerWidth < 768 ? 40 : 132);
    fit(); window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  // Ao abrir o painel: "Bem-vindo, patrão Diego. Como posso te ajudar hoje?" (uma vez por sessão do navegador)
  useEffect(() => {
    let t: Tratamento = guessTratamento(userName);
    try { const v = localStorage.getItem("alfred-trat"); if (v === "patrao" || v === "patroa") t = v; } catch { /* */ }
    const text = alfredGreeting(userName, t);
    setGreeting(text);
    let first = true;
    let recent = false;
    try {
      const at = Number(sessionStorage.getItem("alfred-greeted") || 0);
      first = !at; recent = Date.now() - at < 30000;
      if (first) sessionStorage.setItem("alfred-greeted", String(Date.now()));
    } catch { /* */ }
    if (first || recent) { setBubble(true); if (window.innerWidth < 640) setTimeout(() => setBubble((b) => (turnsRef.current.length ? b : false)), 7000); }
    if (!first) return;
    // Fala a saudação já ao abrir. Se o navegador bloquear o som (sem clique ainda), fala no primeiro toque/tecla.
    const cancelled = false;
    const waitGesture = (fn: () => void) => {
      const once = () => { window.removeEventListener("pointerdown", once, true); window.removeEventListener("keydown", once, true); if (!cancelled) fn(); };
      window.addEventListener("pointerdown", once, true); window.addEventListener("keydown", once, true);
    };
    (async () => {
      let blob: Blob | null = null;
      try {
        const r = await fetch("/api/secretary/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
        if (r.status === 200) blob = await r.blob();
      } catch { /* usa a voz do navegador */ }
      if (cancelled) return;
      if (blob) {
        const url = URL.createObjectURL(blob);
        const play = () => new Audio(url).play();
        try { await play(); } catch { waitGesture(() => { play().catch(() => {}); }); }
        return;
      }
      const browserSay = () => { try { const u = new SpeechSynthesisUtterance(text); u.lang = "pt-BR"; const v = window.speechSynthesis.getVoices().find((x) => x.lang?.toLowerCase().startsWith("pt")); if (v) u.voice = v; window.speechSynthesis.speak(u); } catch { /* */ } };
      if ((navigator as any).userActivation?.hasBeenActive) browserSay(); else waitGesture(browserSay);
    })();
  }, [userName]);

  const getLevels = useCallback((): FaceLevels => {
    const e = engineRef.current;
    return { state: stateRef.current, mic: e?.level ?? 0, out: e?.outLevel ?? 0, simulate: Boolean(e?.simulate) || !e };
  }, []);
  prefsRef.current = prefs;
  voiceOnRef.current = voiceOn;

  const resume = useCallback(() => {
    busyRef.current = false;
    if (activeRef.current && engineRef.current) { engineRef.current.listen(); setState(engineRef.current.dead ? "hearing" : "listening"); }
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
      // Mesmo pedido com o mesmo código: se a internet do celular cair, repete até 2x sem executar a ordem duas vezes
      const rid = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const send = () => apiFetch<{ answer: string; web: boolean; actions: string[]; nav?: string }>("/api/secretary/ask", { method: "POST", json: { question: q, history, userName, tratamento: tratRef.current, rid } });
      const net = (e: unknown) => /load failed|failed to fetch|networkerror|network|aborted|502|503|504/i.test((e as Error)?.message ?? "");
      let r: Awaited<ReturnType<typeof send>> | undefined;
      for (let i = 0; i < 3 && !r; i++) {
        try { r = await send(); } catch (e) { if (!net(e) || i === 2) throw net(e) ? new Error("A conexão caiu antes da resposta chegar. Confira sua internet e mande de novo; se eu já tiver feito, não repito.") : e; await new Promise((ok) => setTimeout(ok, 2500)); }
      }
      if (!r) throw new Error("Sem resposta.");
      setTurns((t) => [...t, { role: "assistant", text: r.answer, web: r.web, actions: r.actions }]);
      if (r.actions?.length) toast(`✅ Alfred: ${r.answer.slice(0, 140)}`);
      if (r.nav) router.push(r.nav);
      if (voiceOnRef.current) { setState("speaking"); await speakWith(engineRef.current, r.answer); }
    } catch (e) {
      const msg = (e as Error).message;
      setTurns((t) => [...t, { role: "assistant", text: `⚠️ ${msg}` }]);
      if (voiceOnRef.current && activeRef.current) { setState("speaking"); await speakWith(engineRef.current, "Tive um problema: " + msg.slice(0, 160)); }
    } finally {
      resume();
    }
  }, [resume, toast, router, userName]);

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
    eng.onDead = () => { setManual(true); setState("hearing"); };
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
    setState(eng.dead ? "hearing" : "listening");
  }

  function endSession() {
    setManual(false);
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
    if (state === "thinking") return;
    // ouvindo: o toque envia na hora o que você falou (para encerrar, use "Encerrar conversa por voz")
    if (engineRef.current?.sendNow()) { setState("thinking"); return; }
    if (state === "hearing") return;
    toast("Pode falar: quando terminar, eu respondo sozinho (ou toque em mim para enviar).");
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
          if (a.message.startsWith("Alfred:")) continue; // o próprio Alfred já avisou na resposta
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

  const lastAssistant = [...turns].reverse().find((t) => t.role === "assistant");
  const caption = lastAssistant ? (lastAssistant.text.length > 260 ? lastAssistant.text.slice(0, 260) + "…" : lastAssistant.text) : greeting;
  const lastActions = lastAssistant?.actions?.length ? [...new Set(lastAssistant.actions)] : [];
  const hint = !active ? "toque em mim para falar" : state === "hearing" ? (manual ? "ouvindo · toque em mim ao terminar" : "ouvindo") : state === "listening" ? "pode falar" : state === "thinking" ? "pensando" : state === "speaking" ? "falando (toque para interromper)" : "pronto";

  return (
    <>
      {node}
      {/* Alfred: holograma flutuante, sem fundo e sem moldura. Toque nele para falar por voz. */}
      <div className="pointer-events-none fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] right-1 z-[45] flex items-end gap-1 md:bottom-2 md:right-3">
        <div className="pointer-events-auto mb-12 flex max-w-[min(80vw,320px)] flex-col items-end gap-2 md:mb-16">
          {prefsOpen && prefs && (
            <div className="glass-strong w-[min(86vw,320px)] space-y-2 rounded-2xl p-3 text-sm shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <span>Me chamar de</span>
                <select value={trat} onChange={(e) => { const v = e.target.value as Tratamento; setTrat(v); try { localStorage.setItem("alfred-trat", v); } catch { /* */ } }} className="rounded-lg border border-line bg-panel px-2 py-1 text-xs">
                  <option value="patrao">Patrão</option>
                  <option value="patroa">Patroa</option>
                </select>
              </div>
              <PrefRow label={<span className="flex items-center gap-1.5">{prefs.voiceAlerts ? <BellRing className="h-3.5 w-3.5 text-accent" /> : <BellOff className="h-3.5 w-3.5" />} Avisos falados (leads, agenda)</span>} checked={prefs.voiceAlerts} onChange={(v) => savePrefs({ voiceAlerts: v })} />
              <div className={cn("space-y-2", !prefs.voiceAlerts && "pointer-events-none opacity-50")}>
                <PrefRow label="Anunciar novos leads" checked={prefs.leads} onChange={(v) => savePrefs({ leads: v })} />
                <PrefRow label="Falar o nome do lead" checked={prefs.leadName} onChange={(v) => savePrefs({ leadName: v })} />
                <PrefRow label="Anunciar agendamentos" checked={prefs.agenda} onChange={(v) => savePrefs({ agenda: v })} />
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
                <span>Voz</span>
                <select value={prefs.voice} onChange={(e) => savePrefs({ voice: e.target.value as Prefs["voice"] })} className="rounded-lg border border-line bg-panel px-2 py-1 text-xs">
                  <option value="elevenlabs">ElevenLabs{prefs.hasElevenLabs ? "" : " (não configurado)"}</option>
                  <option value="openai">Voz do ChatGPT</option>
                </select>
              </div>
              {!prefs.hasOpenAI && <p className="text-[11px] text-warn">Cadastre a chave da OpenAI em Configurações de IA para o Alfred conversar.</p>}
            </div>
          )}
          {bubble && (
            <div className="alfred-bubble rounded-2xl rounded-br-sm px-3.5 py-2.5 text-sm shadow-2xl">
              <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold text-emerald-300">
                <span className={cn("h-1.5 w-1.5 rounded-full", state === "hearing" ? "animate-pulse bg-emerald-400" : active ? "bg-emerald-300" : "bg-emerald-500/60")} />
                Alfred{active ? ` · ${hint.toLowerCase()}` : ""}
                <div className="ml-auto flex items-center gap-2 text-emerald-100/70">
                  <button onClick={() => { setVoiceOn(!voiceOn); engineRef.current?.stopPlayback(); }} className="hover:text-white" title={voiceOn ? "Silenciar" : "Falar as respostas"}>{voiceOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}</button>
                  <button onClick={() => setPanel(true)} className="hover:text-white" title="Digitar um comando (Ctrl+K)"><Keyboard className="h-3.5 w-3.5" /></button>
                  <button onClick={() => setPrefsOpen(!prefsOpen)} className={cn("hover:text-white", prefsOpen && "text-white")} title="Preferências"><Settings2 className="h-3.5 w-3.5" /></button>
                  <button onClick={() => { setBubble(false); setPrefsOpen(false); }} className="hover:text-white" title="Esconder"><X className="h-3.5 w-3.5" /></button>
                </div>
              </div>
              <div className="leading-snug text-white">
                {state === "thinking" ? <span className="flex items-center gap-1.5 text-emerald-100"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Um momento…</span> : caption}
              </div>
              {lastActions.length > 0 && state !== "thinking" && <div className="mt-1.5 flex flex-wrap gap-1">{lastActions.map((a) => <span key={a} className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] text-emerald-300"><Zap className="h-2.5 w-2.5" />{ACTION_LABEL[a] ?? a}</span>)}</div>}
              {active && (state === "listening" || state === "hearing") && <button onClick={() => { if (engineRef.current?.sendNow()) setState("thinking"); }} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-400/90 py-1.5 text-[12px] font-bold text-[#03301c] hover:bg-emerald-300"><Send className="h-3 w-3" /> Terminei de falar · enviar</button>}
              {active && <button onClick={endSession} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-400/30 py-1 text-[11px] text-red-300 hover:bg-red-500/10"><PhoneOff className="h-3 w-3" /> Encerrar conversa por voz</button>}
            </div>
          )}
        </div>
        <button onClick={() => { if (!bubble) setBubble(true); onOrbTap(); }} aria-label="Alfred" title={active ? "Alfred está ouvindo: toque para enviar o que você falou" : "Toque no Alfred para falar com ele"} className={cn("pointer-events-auto relative -mb-1 block", active && "alfred-live")}>
          <BrainHologram getLevels={getLevels} width={Math.round(holoSize * 1.45)} height={Math.round(holoSize * 1.45)} />
          {active && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full bg-emerald-300/90 px-2 py-px text-[10px] font-extrabold text-[#03301c] shadow">{state === "speaking" ? "falando" : state === "thinking" ? "pensando" : "ouvindo"}</span>}
        </button>
      </div>

      {/* Conversa completa por texto (opcional) */}
      {panel && (
        <div className="fixed inset-0 z-[57] flex items-start justify-center bg-black/50 p-3 backdrop-blur-sm md:p-4" onClick={() => setPanel(false)}>
          <div className="glass-strong mt-6 flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl shadow-2xl md:mt-10" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Orb state={state} size={28} />
              <b className="text-sm">Alfred</b>
              <span className="hidden text-xs text-muted sm:inline">seu mordomo: faz tudo no painel por você</span>
              <button onClick={() => { setVoiceOn(!voiceOn); engineRef.current?.stopPlayback(); }} className="ml-auto text-muted hover:text-accent">{voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button>
              <button onClick={() => setPanel(false)} className="text-muted hover:text-ink"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {!turns.length && (
                <div className="space-y-2 py-4 text-center text-sm text-muted">
                  <p>Às suas ordens, {tratamentoWord(trat)}. Exemplos:</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {["Crie um site para a Pizzaria Bella em Salvador", "Ofereça um site para a Barbearia do Zé no 71 99999-9999", "Escreva uma copy para vender meu curso", "Quanto vendi este mês?"].map((s) => (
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
                placeholder="Dê uma ordem ao Alfred…" className="min-w-0 flex-1 rounded-xl border border-line bg-bg/70 px-3 py-2.5 text-sm outline-none focus:border-accent/60" />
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
