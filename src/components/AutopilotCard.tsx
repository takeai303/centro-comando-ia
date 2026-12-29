"use client";
// Piloto automático dos especialistas (fica na tela de Especialistas): liga cada um e define o WhatsApp das aprovações
import { useEffect, useState } from "react";
import { Bot } from "lucide-react";
import { apiFetch, Button, Card, Input, Label, Select, Switch } from "@/components/ui";

const JOBS = [
  ["AUTOPILOT_SOCIAL", "📸 Bia · Social Media", "Todo dia: 1 Reel em vídeo + Stories em carrossel sobre vendas, marketing e negócios. Responda SIM e ela publica no Instagram."],
  ["AUTOPILOT_COPY", "✍️ Lucas · Copywriter", "Todo dia: 3 textos de anúncio + 1 texto de disparo no WhatsApp. Responda SIM para aprovar."],
  ["AUTOPILOT_TRAFEGO", "📊 Rafael · Gestor de Tráfego", "Todo dia: relatório das campanhas da Meta com recomendações (não mexe em nada)."],
  ["AUTOPILOT_ESTRATEGISTA", "🧭 Thiago · Estrategista", "Todo dia: resumo do negócio com 3 ações práticas para hoje."],
  ["AUTOPILOT_WEB", "🎨 Camila · Web Designer", "Todo dia: 1 melhoria do site/página de vendas com o texto pronto."],
  ["AUTOPILOT_JURIDICO", "⚖️ Dr. Henrique · Jurídico", "Todo dia: 1 orientação jurídica prática para o negócio."],
  ["AUTOPILOT_CONTABIL", "🧮 Marcos · Contábil", "Todo dia: resumo financeiro (vendas, ticket, reembolsos) e 1 dica de imposto ou caixa."],
  ["AUTOPILOT_RH", "👩‍💼 Sofia · Recrutadora (RH)", "Todo dia: candidatos que conversaram com ela (dados, perfil e quem vale contratar) e quem se afiliou ao produto."],
  ["AUTOPILOT_VENDAS", "🤝 Juliana · Vendas", "Todo dia: o que está travando as vendas nas conversas e 1 script pronto para usar."],
] as const;

export function AutopilotCard({ only }: { only?: string[] } = {}) {
  const jobs = JOBS.filter((j) => !only || only.includes(j[0]));
  const [v, setV] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    Promise.all(["especialistas", "bia"].map((pg) => apiFetch<any>(`/api/settings?page=${pg}`).catch(() => ({})))).then((rs) => {
      const o: Record<string, string> = {};
      for (const r of rs) for (const d of r.defs ?? []) o[d.key] = r.values?.[d.key]?.value ?? d.default ?? "";
      setV(o);
    }).catch(() => setV({}));
  }, []);
  if (!v) return null;
  const set = (k: string, val: string) => setV({ ...v, [k]: val });
  // Liga/desliga e horário de cada especialista salvam na hora (sem precisar clicar em Salvar)
  const setNow = async (k: string, val: string) => {
    setV({ ...v, [k]: val });
    try { await apiFetch("/api/settings", { method: "POST", json: { values: { [k]: val } } }); setMsg(k.startsWith("AUTOPILOT_HOUR_") ? "Horário salvo." : val === "on" ? "Ligado e salvo." : "Desligado e salvo: ele não manda mais nada."); }
    catch (e) { setMsg((e as Error).message); }
  };
  const test = async (key: string) => {
    setBusy(true); setMsg("Enviando teste para o seu WhatsApp...");
    try { await apiFetch("/api/autopilot/test", { method: "POST", json: { key } }); setMsg("Teste enviado! Confira o WhatsApp das aprovações."); }
    catch (e) { setMsg(`Não enviou: ${(e as Error).message}`); } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true); setMsg("");
    try {
      await apiFetch("/api/settings", { method: "POST", json: { values: Object.fromEntries(["AUTOPILOT_PHONE", "AUTOPILOT_HOUR", ...JOBS.map((j) => j[0])].map((k) => [k, v[k] ?? ""])) } });
      setMsg(JOBS.some((j) => v[j[0]] === "on") ? "Salvo! Os especialistas ligados começam no próximo horário de envio (se o horário de hoje já passou, em alguns minutos)." : "Salvo.");
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Card title={only?.length === 1 ? "Piloto automático" : "Piloto automático do time"} icon={<Bot className="h-4 w-4" />}>
      <p className="mb-3 text-xs text-muted">Só quem estiver <b>ligado</b> manda o trabalho, no <b>horário escolhido</b> para ele, direto no seu WhatsApp. Desligou, ele para na hora. O que vai para o ar (post, copy) só sai depois que você responder <b>SIM</b>.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label hint="Com 55 e DDD. Mais de um: separe por vírgula">WhatsApp que recebe as aprovações</Label><Input value={v.AUTOPILOT_PHONE ?? ""} onChange={(e) => set("AUTOPILOT_PHONE", e.target.value)} placeholder="5571999999999" /></div>
        <div><Label hint="Cada especialista pode ter o próprio horário na lista abaixo">Horário geral de envio</Label><Select value={v.AUTOPILOT_HOUR || "9"} onChange={(e) => set("AUTOPILOT_HOUR", e.target.value)}>{[7, 8, 9, 10, 11, 12, 14, 16, 18].map((h) => <option key={h} value={String(h)}>{h}h</option>)}</Select></div>
      </div>
      <div className="mt-4 space-y-2">
        {jobs.map(([k, t, d]) => (
          <div key={k} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
            <div><p className="text-sm font-semibold">{t}</p><p className="text-xs text-muted">{d}</p></div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={() => test(k.replace("AUTOPILOT_", "").toLowerCase())} disabled={busy}>Testar agora</Button>
              <Select value={v[`AUTOPILOT_HOUR_${k.replace("AUTOPILOT_", "")}`] || ""} onChange={(e) => setNow(`AUTOPILOT_HOUR_${k.replace("AUTOPILOT_", "")}`, e.target.value)} className="w-24"><option value="">{`${v.AUTOPILOT_HOUR || "9"}h (geral)`}</option>{[7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((h) => <option key={h} value={String(h)}>{h}h</option>)}</Select>
              <Switch checked={v[k] === "on"} onChange={(x) => setNow(k, x ? "on" : "off")} />
            </div>
          </div>
        ))}
      </div>
      {jobs.some((j) => j[0] === "AUTOPILOT_SOCIAL") && <label className="mt-3 flex items-center gap-2 text-xs"><input type="checkbox" checked={v.AUTOPILOT_SOCIAL_AUTO === "on"} onChange={(e) => setNow("AUTOPILOT_SOCIAL_AUTO", e.target.checked ? "on" : "off")} /> Bia publica o Reel e os Stories <b>sozinha</b>, sem pedir SIM (você recebe o aviso no WhatsApp)</label>}
      <div className="mt-4 flex flex-wrap items-center gap-3"><Button onClick={save} loading={busy}>Salvar</Button>{msg && <span className="text-xs text-muted">{msg}</span>}</div>
      <p className="mt-2 text-[11px] text-muted">O Social Media precisa do Instagram conectado. O Gestor de tráfego precisa da conta de anúncios da Meta conectada em Tráfego Pago. Os envios saem entre 7h e 21h.</p>
    </Card>
  );
}
