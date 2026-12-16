"use client";
// Funil em conversa (o que o visitante vê): mensagens com "digitando…", perguntas com opções, captura e resultado
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, X } from "lucide-react";
import { fillVars, isChatNode, type Flow, type FlowNode } from "@/lib/funnel-flow";

type Msg = { from: "bot" | "me"; text: string };
type Props = { flow: Flow; start: string; slug: string; orgName: string; whatsapp: string; checkout: string; pixelId?: string; preview?: boolean; base?: string };

declare global { interface Window { fbq?: (...a: unknown[]) => void } }
const track = (ev?: string) => { if (ev) try { window.fbq?.("track", ev); } catch { /* sem pixel */ } };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function FunnelChat({ flow, start, slug, orgName, whatsapp, checkout, preview, base }: Props) {
  const root = base ?? `/f/${slug}`;
  const byId = useMemo(() => new Map(flow.nodes.map((n) => [n.id, n])), [flow]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [typing, setTyping] = useState<string | null>(null);
  const [ask, setAsk] = useState<FlowNode | null>(null);
  const [value, setValue] = useState("");
  const [err, setErr] = useState("");
  const [sheet, setSheet] = useState(false);
  const [end, setEnd] = useState<{ text: string; button: string; href: string } | null>(null);
  const vars = useRef<Record<string, string>>({});
  const answers = useRef<{ q: string; a: string }[]>([]);
  const score = useRef(0);
  const lead = useRef({ name: "", email: "", phone: "" });
  const bottom = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const v = (t?: string) => fillVars(t ?? "", { ...vars.current, respostas: answers.current.map((x) => `${x.q} ${x.a}`).join(" · ") });
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, typing, ask, end]);

  async function save(done: boolean) {
    if (preview) return;
    await fetch("/api/public/funnel-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, ...lead.current, answers: answers.current, score: score.current, done }) }).catch(() => {});
  }
  const waLink = (text: string) => (whatsapp ? `https://wa.me/${whatsapp.length <= 11 ? `55${whatsapp}` : whatsapp}?text=${encodeURIComponent(text)}` : "#");

  async function run(id?: string) {
    let n = id ? byId.get(id) : undefined;
    while (n) {
      if (n.type === "message") {
        const phrases = n.typing?.filter(Boolean) ?? [];
        const wait = n.waitMs ?? 1100;
        if (phrases.length) for (const p of phrases) { setTyping(p); await sleep(Math.max(700, wait / phrases.length)); }
        else { setTyping(""); await sleep(wait); }
        setTyping(null);
        const txt = v(n.text);
        setMsgs((m) => [...m, { from: "bot", text: txt }]);
        track(n.pixel);
        n = n.next ? byId.get(n.next) : undefined;
        continue;
      }
      if (n.type === "question" || n.type === "capture") {
        setTyping(""); await sleep(n.waitMs ?? 700); setTyping(null);
        const txt = v(n.text);
        setMsgs((m) => [...m, { from: "bot", text: txt }]);
        setValue(""); setErr(""); setAsk(n);
        return; // espera a resposta
      }
      if (n.type === "score") { n = byId.get((score.current >= (n.threshold ?? 0) ? n.next : n.elseNext) ?? ""); continue; }
      if (n.type === "end") {
        track(n.pixel);
        await save(true);
        if (n.text) { const txt = v(n.text); setTyping(""); await sleep(800); setTyping(null); setMsgs((m) => [...m, { from: "bot", text: txt }]); }
        const href = n.action === "whatsapp" ? waLink(v(n.waText || "Olá! Vim pelo site. Meu nome é {{nome}}.")) : n.action === "checkout" ? checkout : n.action === "url" ? (n.url || "#") : n.pageId ? `${root}/${n.pageId}` : (n.next ? hrefOf(byId.get(n.next)) : "#");
        setEnd({ text: "", button: n.button || "Continuar", href });
        return;
      }
      // página ou checkout no meio da conversa: leva direto
      const href = hrefOf(n);
      if (href && href !== "#") { await save(true); window.location.href = href; }
      return;
    }
  }
  function hrefOf(n?: FlowNode) {
    if (!n) return "#";
    if (n.type === "page" && n.pageId) return `${root}/${n.pageId}`;
    if (n.type === "checkout") return checkout;
    return "#";
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const first = byId.get(start) ?? flow.nodes.find(isChatNode);
    run(first?.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function answer(text: string, opt?: { score?: number; next?: string }) {
    const n = ask;
    if (!n) return;
    const shown = text.trim();
    if (n.type === "capture") {
      const t = shown;
      if (n.input === "name" && t.length < 2) return setErr("Escreva o seu nome.");
      if (n.input === "whatsapp") { const d = t.replace(/\D/g, ""); if (d.length < 10 || d.length > 13) return setErr("Escreva o WhatsApp com DDD."); lead.current.phone = d; }
      if (n.input === "email") { if (!/^\S+@\S+\.\S+$/.test(t)) return setErr("Escreva um e-mail válido."); lead.current.email = t.toLowerCase(); }
      if (n.input === "name") { lead.current.name = t; vars.current.nome = t.split(/\s+/)[0]; }
      if (!t) return setErr("Escreva a sua resposta.");
    }
    if (!shown) return;
    if (n.field && !(n.type === "capture" && n.input === "name")) vars.current[n.field.toLowerCase()] = shown;
    answers.current.push({ q: n.field || (n.text ?? "").slice(0, 60), a: shown });
    if (opt?.score && n.scoring) score.current += opt.score;
    setAsk(null); setSheet(false);
    setMsgs((m) => [...m, { from: "me", text: shown }]);
    track(n.pixel);
    if (n.type === "capture" && (n.input === "whatsapp" || n.input === "email")) save(false);
    await run(n.type === "question" && n.branch && opt?.next ? opt.next : n.next);
  }

  const placeholder = ask?.placeholder || (ask?.input === "whatsapp" ? "(00) 00000-0000" : ask?.input === "email" ? "seu@email.com" : "Escreva aqui");
  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f4f5f7] text-[#0f172a] [font-family:Inter,system-ui,sans-serif]">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-sm font-black text-white">{(orgName || "?").slice(0, 1).toUpperCase()}</span>
        <div className="leading-tight"><b className="block text-sm">{orgName || "Atendimento"}</b><span className="text-[11px] text-emerald-600">● online agora</span></div>
        {preview && <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-500">Prévia</span>}
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 space-y-2.5 px-4 py-5">
        {msgs.map((m, i) => (
          <div key={i} className={m.from === "me" ? "flex justify-end" : "flex justify-start"}>
            <div className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-[15px] leading-snug shadow-sm ${m.from === "me" ? "rounded-br-md bg-slate-900 text-white" : "rounded-bl-md bg-white"}`} style={{ animation: "fcIn .25s ease" }}>{m.text}</div>
          </div>
        ))}
        {typing !== null && (
          <div className="flex items-center gap-2">
            <div className="flex gap-1 rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-sm">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 rounded-full bg-slate-400" style={{ animation: `fcDot 1s ${i * 0.15}s infinite` }} />)}</div>
            {typing && <span className="text-xs text-slate-500">{typing}</span>}
          </div>
        )}
        {ask?.type === "question" && ask.display !== "list" && (
          <div className="flex flex-col items-end gap-2 pt-1">
            {(ask.options ?? []).map((o, i) => <button key={i} onClick={() => answer(o.label, o)} className="rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-[15px] font-semibold shadow-sm transition hover:border-slate-900 hover:bg-slate-900 hover:text-white">{o.label}</button>)}
          </div>
        )}
        {ask?.type === "question" && ask.display === "list" && (
          <div className="flex justify-end pt-1"><button onClick={() => setSheet(true)} className="flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-2.5 text-[15px] font-bold text-white shadow">{ask.placeholder || "Escolher uma opção"} <ChevronDown className="h-4 w-4" /></button></div>
        )}
        {end && (
          <div className="pt-2 text-center">
            <a href={end.href} className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-7 py-4 text-base font-black text-white shadow-lg transition hover:bg-emerald-600" style={{ animation: "fcPulse 1.6s ease-in-out infinite" }}>{end.button} <ArrowRight className="h-5 w-5" /></a>
          </div>
        )}
        <div ref={bottom} className="h-24" />
      </main>
      {ask?.type === "capture" && (
        <form onSubmit={(e) => { e.preventDefault(); answer(value); }} className="sticky bottom-0 border-t border-slate-200 bg-white px-3 py-3">
          {err && <p className="mx-auto mb-1.5 max-w-xl text-xs font-semibold text-red-600">{err}</p>}
          <div className="mx-auto flex max-w-xl gap-2">
            <input autoFocus value={value} onChange={(e) => { setValue(e.target.value); setErr(""); }} placeholder={placeholder}
              inputMode={ask.input === "whatsapp" ? "tel" : ask.input === "email" ? "email" : "text"} autoComplete={ask.input === "name" ? "given-name" : ask.input === "whatsapp" ? "tel" : ask.input === "email" ? "email" : "off"}
              className="min-w-0 flex-1 rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-[16px] outline-none focus:border-slate-900" />
            <button className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white"><ArrowRight className="h-5 w-5" /></button>
          </div>
        </form>
      )}
      {sheet && ask?.type === "question" && (
        <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => setSheet(false)}>
          <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center"><b className="flex-1">{v(ask.text)}</b><button onClick={() => setSheet(false)} className="text-slate-400"><X className="h-5 w-5" /></button></div>
            <div className="max-h-[60vh] space-y-1.5 overflow-y-auto">
              {(ask.options ?? []).map((o, i) => <button key={i} onClick={() => answer(o.label, o)} className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-left text-[15px] font-semibold hover:border-slate-900">{o.label}<Check className="h-4 w-4 text-slate-300" /></button>)}
            </div>
          </div>
        </div>
      )}
      <style>{`@keyframes fcIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@keyframes fcDot{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}@keyframes fcPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}`}</style>
    </div>
  );
}

// Pixel da Meta nas páginas do funil (só se o funil tiver o ID do pixel)
export function MetaPixel({ id }: { id?: string }) {
  useEffect(() => {
    if (!id || window.fbq) return;
    /* eslint-disable */
    (function (f: any, b: any, e: string, v: string) { if (f.fbq) return; const n: any = (f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }); if (!f._fbq) f._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = []; const t = b.createElement(e); t.async = true; t.src = v; const s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    /* eslint-enable */
    const fbq = (window as Window).fbq as ((...a: unknown[]) => void) | undefined;
    fbq?.("init", id);
    fbq?.("track", "PageView");
  }, [id]);
  return null;
}
