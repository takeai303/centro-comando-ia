"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// Bia · Social Media para TODOS os clientes: cada um diz como quer os conteúdos (público, temas, tom, cor)
// e ela manda todo dia no WhatsApp 1 Reel de quadro branco (40–60 s, com a logo) + Stories em carrossel para escolher.
import { useEffect, useState } from "react";
import { Clapperboard } from "lucide-react";
import { apiFetch, Card, Button, Input, Label, Select, Switch } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";

export default function BiaPage() {
  const [v, setV] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    apiFetch<any>("/api/settings?page=bia").then((r) => {
      const o: Record<string, string> = {};
      for (const d of r.defs ?? []) o[d.key] = r.values?.[d.key]?.value ?? d.default ?? "";
      setV(o);
    }).catch(() => setV({}));
  }, []);
  if (!v) return null;
  const set = (k: string, val: string) => setV({ ...v, [k]: val });
  const save = async (extra: Record<string, string> = {}) => {
    setBusy(true); setMsg("");
    try {
      const values = { ...v, ...extra };
      await apiFetch("/api/settings", { method: "POST", json: { values: Object.fromEntries(["AUTOPILOT_PHONE", "AUTOPILOT_SOCIAL", "AUTOPILOT_HOUR_SOCIAL", "AUTOPILOT_SOCIAL_AUTO", "BIA_BRIEF", "BIA_COLOR"].map((k) => [k, values[k] ?? ""])) } });
      setV(values); setMsg("Salvo!");
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const test = async () => {
    setBusy(true); setMsg("A Bia está criando o conteúdo... em poucos minutos chega no seu WhatsApp.");
    try { await save(); await apiFetch("/api/bia/test", { method: "POST" }); }
    catch (e) { setMsg(`Não deu certo: ${(e as Error).message}`); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageHeader title="Bia · Reels e Stories" subtitle="Todo dia a Bia cria 1 Reel (40 a 60 s, estilo quadro branco, com a sua logo e narração) e Stories em carrossel para o seu Instagram. Ela manda no seu WhatsApp e você escolhe o que publicar." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Como você quer os conteúdos" icon={<Clapperboard className="h-4 w-4" />}>
          <Label hint="Público, temas, tom de voz e o que ela nunca deve falar">Diga à Bia como você quer os criativos</Label>
          <textarea className="mt-1 min-h-40 w-full rounded-xl border border-line bg-panel p-3 text-sm" value={v.BIA_BRIEF ?? ""} onChange={(e) => set("BIA_BRIEF", e.target.value)}
            placeholder="Ex.: Falar com donas de salão de beleza. Temas: atrair clientes, fidelizar, cobrar sem perder cliente. Tom leve e direto. Sempre terminar chamando no WhatsApp. Nunca citar concorrentes." />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><Label>Cor principal dos vídeos</Label><div className="flex items-center gap-2"><input type="color" value={v.BIA_COLOR || "#1565c0"} onChange={(e) => set("BIA_COLOR", e.target.value)} className="h-10 w-12 rounded-lg border border-line" /><Input value={v.BIA_COLOR || "#1565c0"} onChange={(e) => set("BIA_COLOR", e.target.value)} /></div></div>
            <div><Label>Horário que ela manda</Label><Select value={v.AUTOPILOT_HOUR_SOCIAL || "9"} onChange={(e) => set("AUTOPILOT_HOUR_SOCIAL", e.target.value)}>{[7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((h) => <option key={h} value={String(h)}>{h}h</option>)}</Select></div>
          </div>
          <p className="mt-3 text-xs text-muted">A logo que aparece nos vídeos é a logo da sua empresa (Configurações → Minha empresa).</p>
        </Card>
        <Card title="Entrega e publicação">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
            <div><p className="text-sm font-semibold">Bia ligada</p><p className="text-xs text-muted">Todo dia, no horário escolhido. Desligou, ela para.</p></div>
            <Switch checked={v.AUTOPILOT_SOCIAL === "on"} onChange={(x) => save({ AUTOPILOT_SOCIAL: x ? "on" : "off" })} />
          </div>
          <div className="mt-3"><Label hint="Com 55 e DDD">WhatsApp que recebe os conteúdos</Label><Input value={v.AUTOPILOT_PHONE ?? ""} onChange={(e) => set("AUTOPILOT_PHONE", e.target.value)} placeholder="5571999999999" /></div>
          <div className="mt-3 rounded-xl bg-panel-2 p-3 text-xs text-muted">
            No WhatsApp você responde com uma palavra: <b>REELS</b> (só o Reel), <b>STORIES</b> (só os Stories), <b>TUDO</b> ou <b>NÃO</b>.
          </div>
          <label className="mt-3 flex items-center gap-2 text-xs"><input type="checkbox" checked={v.AUTOPILOT_SOCIAL_AUTO === "on"} onChange={(e) => set("AUTOPILOT_SOCIAL_AUTO", e.target.checked ? "on" : "off")} /> Publicar sozinha, sem perguntar (você só recebe o aviso)</label>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button onClick={() => save()} loading={busy}>Salvar</Button>
            <Button variant="ghost" onClick={test} disabled={busy}>Gerar um agora</Button>
          </div>
          {msg && <p className="mt-2 text-xs text-muted">{msg}</p>}
          <p className="mt-3 text-[11px] text-muted">Para publicar, conecte o Instagram da empresa em Configurações → Integrações.</p>
        </Card>
      </div>
    </div>
  );
}
