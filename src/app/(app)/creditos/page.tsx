"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
// Créditos de IA: o time usa as chaves da Matriz e cada uso desconta créditos. Os do plano renovam todo mês.
import { useEffect, useState } from "react";
import { Coins, ExternalLink, Copy } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Button, Card } from "@/components/ui";
import { cn } from "@/lib/format";

const n = (v: number) => Math.max(0, Math.round(v)).toLocaleString("pt-BR");
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function Page() {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState("");
  const [pack, setPack] = useState(""); const [doc, setDoc] = useState(""); const [met, setMet] = useState("PIX"); const [busy, setBusy] = useState(false); const [pay, setPay] = useState<any>(null);
  const load = () => apiFetch<any>("/api/credits").then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const buy = async () => { setBusy(true); setErr(""); try { setPay(await apiFetch<any>("/api/credits", { method: "POST", json: { pack, cpfCnpj: doc, metodo: met } })); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  if (!d) return <div className="p-6 text-sm text-muted">{err || "Carregando..."}</div>;
  const pct = d.allowance ? Math.min(100, (d.usedMonth / d.allowance) * 100) : 0;
  return (
    <div className="space-y-4">
      <PageHeader title="Créditos de IA" subtitle="Você não precisa colar chave nenhuma: o seu time de IA já vem ligado. Cada coisa que ele faz (responder, escrever, criar imagem, pesquisar) usa alguns créditos. Os créditos do plano renovam todo mês." />
      {d.master && <Card title="Matriz"><p className="text-sm text-muted">A Matriz não gasta créditos. Abaixo está o gasto de cada cliente neste mês.</p></Card>}
      {!d.master && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card title="Créditos disponíveis" icon={<Coins className="h-4 w-4" />}><b className="text-3xl">{n(d.total)}</b><p className="mt-1 text-xs text-muted">{n(d.monthLeft)} do plano + {n(d.extraLeft)} comprados</p></Card>
          <Card title="Usados neste mês">
            <b className="text-3xl">{n(d.usedMonth)}</b><span className="text-sm text-muted"> de {n(d.allowance)}</span>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-panel-2"><div className={cn("h-full rounded-full", pct >= 100 ? "bg-bad" : pct >= 80 ? "bg-amber-500" : "bg-accent")} style={{ width: `${pct}%` }} /></div>
            <p className="mt-1 text-xs text-muted">Renova no dia 1º do próximo mês. Os comprados não vencem.</p>
          </Card>
          <Card title="Onde você usou">
            {d.usage.length ? <ul className="space-y-1 text-sm">{d.usage.map((u: any) => <li key={u.kind} className="flex justify-between"><span>{u.label}</span><b>{n(u.credits)}</b></li>)}</ul> : <p className="text-sm text-muted">Nada ainda neste mês.</p>}
          </Card>
        </div>
      )}
      {!d.master && (
        <Card title="Comprar mais créditos">
          <div className="grid gap-3 md:grid-cols-3">
            {d.packs.map((p: any) => (
              <button key={p.id} onClick={() => { setPack(p.id); setPay(null); }} className={cn("rounded-2xl border p-4 text-left", pack === p.id ? "border-accent bg-accent/10" : "border-line hover:border-accent/50")}>
                <b className="text-xl">{n(p.credits)} créditos</b><span className="mt-1 block text-lg text-accent">{brl(p.price)}</span>
              </button>
            ))}
          </div>
          {pack && !pay && (
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <label className="text-sm">CPF ou CNPJ<input value={doc} onChange={(e) => setDoc(e.target.value)} className="mt-1 block rounded-xl border border-line bg-panel px-3 py-2" placeholder="Só números" /></label>
              <select value={met} onChange={(e) => setMet(e.target.value)} className="rounded-xl border border-line bg-panel px-3 py-2 text-sm"><option value="PIX">Pix</option><option value="CREDIT_CARD">Cartão de crédito</option></select>
              <Button onClick={buy} loading={busy}>Gerar pagamento</Button>
            </div>
          )}
          {pay && (
            <div className="mt-4 rounded-2xl border border-accent/40 bg-accent/5 p-4 text-sm">
              <p>Pague e os <b>{n(pay.credits)} créditos</b> entram sozinhos assim que o pagamento for aprovado.</p>
              {pay.pix?.encodedImage && <img src={`data:image/png;base64,${pay.pix.encodedImage}`} alt="QR Code Pix" className="mt-3 h-44 w-44 rounded-xl bg-white p-2" />}
              {pay.pix?.payload && <button onClick={() => navigator.clipboard.writeText(pay.pix.payload)} className="mt-2 inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs"><Copy className="h-3.5 w-3.5" /> Copiar Pix copia e cola</button>}
              {pay.invoiceUrl && <a href={pay.invoiceUrl} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-xs font-bold text-white"><ExternalLink className="h-3.5 w-3.5" /> Abrir pagamento</a>}
            </div>
          )}
          {err && <p className="mt-2 text-sm text-bad">{err}</p>}
          <p className="mt-3 text-xs text-muted">Usa a sua própria chave de IA? Então você não gasta créditos com ela.</p>
        </Card>
      )}
      {d.orgs && (
        <Card title="Gasto de cada cliente neste mês">
          {d.orgs.length ? (
            <table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted"><th className="py-1">Cliente</th><th>Plano</th><th className="text-right">Créditos usados</th><th className="text-right">Comprados</th></tr></thead>
              <tbody>{d.orgs.map((o: any) => <tr key={o.id} className="border-t border-line"><td className="py-1.5">{o.name}</td><td>{o.plan || "-"}</td><td className="text-right font-bold">{n(o.used)}</td><td className="text-right">{n(o.bought)}</td></tr>)}</tbody></table>
          ) : <p className="text-sm text-muted">Nenhum uso registrado ainda.</p>}
        </Card>
      )}
    </div>
  );
}
