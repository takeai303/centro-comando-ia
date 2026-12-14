"use client";
// Treinamento da IA: o empresário conta sobre a empresa, escolhe o modo e as tarefas, e a IA escreve o prompt
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { apiFetch, Button, Input, Label, Select, Textarea } from "./ui";
import { cn } from "@/lib/format";

const TAREFAS: [string, string][] = [["duvidas", "Tirar dúvidas"], ["agendar", "Agendar horários"], ["vender", "Vender e mandar link de pagamento"], ["qualificar", "Qualificar o lead"], ["orcamento", "Fazer orçamento"], ["pedidos", "Anotar pedidos/entregas"], ["recuperar", "Recuperar quem sumiu"], ["posvenda", "Pós-venda e avaliação no Google"], ["humano", "Passar para humano quando precisar"]];
const MODOS: [string, string, string][] = [["atendimento", "Atendimento", "responde quem chama"], ["prospeccao", "Prospecção ativa", "chama leads que não conhecem a empresa"], ["ambos", "Os dois", "atende e prospecta"]];

export function PromptWizard({ initial, onUse, toast }: { initial?: { empresa?: string; nomeIa?: string }; onUse: (p: string) => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [b, setB] = useState({ empresa: initial?.empresa ?? "", ramo: "", oferta: "", diferenciais: "", publico: "", operacao: "", modo: "atendimento", tarefas: ["duvidas", "vender", "humano"] as string[], tom: "próximo, educado e profissional", nomeIa: initial?.nomeIa ?? "", regras: "" });
  const [out, setOut] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setB({ ...b, [k]: v });
  const gen = async () => {
    setBusy(true);
    try { const r = await apiFetch<{ prompt: string }>("/api/agents/generate-business", { method: "POST", json: b }); setOut(r.prompt); toast("Prompt gerado. Revise e clique em “Usar este prompt”."); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  };
  return (
    <div id="gerar-prompt" className="space-y-3 rounded-2xl border border-accent-2/40 bg-accent-2/5 p-3">
      <b className="flex items-center gap-2 text-sm"><Sparkles className="h-4 w-4 text-accent-2" /> Gerar prompt com IA: conte sobre sua empresa</b>
      <div>
        <Label>O que a IA vai fazer?</Label>
        <div className="grid gap-2 sm:grid-cols-3">
          {MODOS.map(([k, l, d]) => (
            <button key={k} type="button" onClick={() => set("modo", k)} className={cn("rounded-xl border p-2 text-left text-sm transition", b.modo === k ? "border-accent bg-accent/10" : "border-line hover:border-accent/50")}><b className="block">{l}</b><span className="text-xs text-muted">{d}</span></button>
          ))}
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div><Label>Nome da empresa *</Label><Input value={b.empresa} onChange={(e) => set("empresa", e.target.value)} placeholder="Ex.: Barbearia do Zé" /></div>
        <div><Label>Ramo</Label><Input value={b.ramo} onChange={(e) => set("ramo", e.target.value)} placeholder="Ex.: barbearia, clínica, loja de roupas" /></div>
      </div>
      <div><Label>O que você vende (produtos, serviços e preços) *</Label><Textarea rows={3} value={b.oferta} onChange={(e) => set("oferta", e.target.value)} placeholder="Ex.: Corte R$ 40, barba R$ 30, combo R$ 60, pacote mensal R$ 120…" /></div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div><Label>Diferenciais</Label><Textarea rows={2} value={b.diferenciais} onChange={(e) => set("diferenciais", e.target.value)} placeholder="Ex.: 10 anos de mercado, atendimento com hora marcada, café e cerveja grátis" /></div>
        <div><Label>Para quem (público)</Label><Textarea rows={2} value={b.publico} onChange={(e) => set("publico", e.target.value)} placeholder="Ex.: homens de 18 a 45 anos do bairro" /></div>
      </div>
      <div><Label>Funcionamento (endereço, horários, entrega, pagamento)</Label><Textarea rows={2} value={b.operacao} onChange={(e) => set("operacao", e.target.value)} placeholder="Ex.: Rua X, 100 – Centro. Seg a sáb 9h–20h. Pix, cartão e dinheiro." /></div>
      <div>
        <Label>Tarefas da IA</Label>
        <div className="flex flex-wrap gap-1.5">
          {TAREFAS.map(([k, l]) => {
            const on = b.tarefas.includes(k);
            return <button key={k} type="button" onClick={() => set("tarefas", on ? b.tarefas.filter((x) => x !== k) : [...b.tarefas, k])} className={cn("rounded-full border px-3 py-1 text-xs", on ? "border-accent bg-accent text-white" : "border-line text-muted hover:text-ink")}>{on ? "✓ " : ""}{l}</button>;
          })}
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div><Label>Nome da assistente</Label><Input value={b.nomeIa} onChange={(e) => set("nomeIa", e.target.value)} placeholder="Ex.: Ana" /></div>
        <div><Label>Tom de voz</Label><Select value={b.tom} onChange={(e) => set("tom", e.target.value)}>{["próximo, educado e profissional", "descontraído e animado", "formal e técnico", "acolhedor e calmo", "direto e objetivo"].map((t) => <option key={t}>{t}</option>)}</Select></div>
      </div>
      <div><Label>Regras extras (opcional)</Label><Input value={b.regras} onChange={(e) => set("regras", e.target.value)} placeholder="Ex.: nunca dar desconto acima de 10%; não atender domingo" /></div>
      <Button onClick={gen} loading={busy} disabled={!b.empresa.trim() || !b.oferta.trim()}><Sparkles className="h-4 w-4" /> Gerar prompt com IA</Button>
      {out && (
        <div className="space-y-2">
          <Textarea rows={12} value={out} onChange={(e) => setOut(e.target.value)} className="font-mono text-[12.5px]" />
          <div className="flex gap-2"><Button size="sm" onClick={() => { onUse(out); toast("Prompt aplicado. Clique em “Salvar tudo”."); }}>Usar este prompt</Button><Button size="sm" variant="ghost" onClick={gen} loading={busy}>Gerar outro</Button></div>
        </div>
      )}
      <p className="text-[11px] text-muted">Também dá para pedir no Claude (conector Scala AI): “treina a IA de atendimento da minha empresa com estas informações…”.</p>
    </div>
  );
}
