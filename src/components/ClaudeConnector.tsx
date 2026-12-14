"use client";
// Integrações → Claude: gera o link do conector MCP para o cliente colar no Claude dele
import { useState } from "react";
import { Bot, Copy, KeyRound, Trash2 } from "lucide-react";
import { apiFetch, Badge, Button, Card, useApi } from "./ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
export function ClaudeConnector({ toast }: { toast: (t: string, tone?: "ok" | "bad") => void }) {
  const { data, reload } = useApi<any>("/api/claude-mcp");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const act = async (action: "generate" | "revoke") => {
    if (action === "revoke" && !confirm("Desconectar o Claude? O link atual para de funcionar.")) return;
    if (action === "generate" && data?.active && !confirm("Gerar um link novo? O link antigo para de funcionar.")) return;
    setBusy(true);
    try { const r: any = await apiFetch("/api/claude-mcp", { method: "POST", json: { action } }); setUrl(r.url ?? ""); toast(action === "revoke" ? "Claude desconectado." : "Link gerado. Copie agora: ele só aparece uma vez."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  };
  return (
    <Card title="Claude (conector MCP)" icon={<Bot className="h-4 w-4" />}>
      <p className="text-sm text-muted">Conecte o painel ao seu Claude. Depois é só pedir no Claude: &quot;sobe uma campanha de R$ 30 por dia para o meu produto&quot;, &quot;analisa meus anúncios e pausa o que está ruim&quot;, &quot;dispara essa mensagem para os leads&quot;. O Claude executa aqui no painel.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {data?.active ? <Badge tone="ok">conectado · chave …{data.hint}</Badge> : <Badge tone="neutral">não conectado</Badge>}
        <Button size="sm" onClick={() => act("generate")} loading={busy}><KeyRound className="h-4 w-4" /> {data?.active ? "Gerar novo link" : "Gerar link do conector"}</Button>
        {data?.active && <Button size="sm" variant="ghost" onClick={() => act("revoke")}><Trash2 className="h-4 w-4" /> Desconectar</Button>}
      </div>
      {url && (
        <div className="mt-3 space-y-2 rounded-xl border border-ok/40 bg-ok/5 p-3 text-sm">
          <b>Seu link (guarde, ele não aparece de novo):</b>
          <div className="flex items-center gap-2"><code className="min-w-0 flex-1 truncate rounded bg-panel px-2 py-1 text-xs">{url}</code><Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(url); toast("Link copiado."); }}><Copy className="h-4 w-4" /> Copiar</Button></div>
          <p className="text-xs text-bad">Esse link dá acesso ao seu painel. Não compartilhe.</p>
        </div>
      )}
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs text-muted">
        <li>Clique em <b>Gerar link do conector</b> e copie o link.</li>
        <li>No Claude (claude.ai ou app): <b>Configurações → Conectores → Adicionar conector personalizado</b>.</li>
        <li>Nome: <b>Scala AI</b>. Cole o link em <b>URL do servidor MCP remoto</b> e clique em <b>Adicionar</b>.</li>
        <li>Numa conversa nova, ative o conector <b>Scala AI</b> no botão de ferramentas e faça o pedido.</li>
      </ol>
    </Card>
  );
}
