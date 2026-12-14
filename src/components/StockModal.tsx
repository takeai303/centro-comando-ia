"use client";
// Estoque de um produto: entrada, saída, contagem e histórico (vendas pagas baixam sozinhas)
import { useState } from "react";
import { apiFetch, Button, Input, Label, Modal, Select, useApi } from "./ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const R: Record<string, string> = { venda: "Venda paga (baixa automática)", entrada: "Entrada", ajuste: "Ajuste", estorno: "Estorno" };

export function StockModal({ product, onClose, onSaved, toast }: { product: { id: string; name: string; stock?: number } | null; onClose: () => void; onSaved: () => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const { data, reload } = useApi<any[]>(product ? `/api/products/${product.id}/stock` : null);
  const [f, setF] = useState({ action: "add", qty: "", note: "" });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { const r: any = await apiFetch(`/api/products/${product!.id}/stock`, { method: "POST", json: { ...f, qty: Number(f.qty) } }); toast(`Estoque atualizado: ${r.stock} unidade(s).`); setF({ action: "add", qty: "", note: "" }); reload(); onSaved(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  };
  return (
    <Modal open={!!product} onClose={onClose} title={`Estoque · ${product?.name ?? ""}`}>
      <div className="space-y-3">
        <div className="grid grid-cols-[1fr_110px] gap-2">
          <div><Label>O que aconteceu</Label><Select value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })}><option value="add">Chegou mercadoria (entrada)</option><option value="remove">Saída manual (perda, troca, uso)</option><option value="set">Contei o estoque (definir número exato)</option></Select></div>
          <div><Label>Quantidade</Label><Input type="number" min={0} value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></div>
        </div>
        <Input placeholder="Observação (opcional): nota do fornecedor, motivo…" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        <Button onClick={save} loading={busy} disabled={f.qty === ""}>Salvar movimento</Button>
        <div>
          <Label>Histórico</Label>
          <div className="max-h-64 space-y-1 overflow-auto text-sm">
            {!data?.length ? <p className="text-muted">Sem movimentos ainda. As vendas pagas aparecem aqui sozinhas.</p> : data.map((m) => (
              <div key={m.id} className="flex items-center gap-2 rounded-lg border border-line px-2 py-1.5">
                <b className={m.delta < 0 ? "w-12 text-bad" : "w-12 text-ok"}>{m.delta > 0 ? `+${m.delta}` : m.delta}</b>
                <span className="min-w-0 flex-1 truncate">{R[m.reason] ?? m.reason}{m.note ? ` · ${m.note}` : ""}</span>
                <span className="text-xs text-muted">saldo {m.balance} · {new Date(m.createdAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
