"use client";
import { useEffect, useState } from "react";
import { Save, PlugZap, Copy, KeyRound, CheckCircle2, Link2, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, ErrorBox, Input, Label, Loading, Select, Textarea, useApi, useToast } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

const TESTS: Record<string, { id: string; label: string }[]> = {
  ai: [{ id: "openai", label: "Testar OpenAI" }, { id: "gemini", label: "Testar Gemini" }],
  asaas: [{ id: "asaas", label: "Testar Asaas" }],
  meta: [{ id: "meta", label: "Testar Meta Ads" }],
  email: [{ id: "gmail", label: "Testar Gmail" }, { id: "outlook", label: "Testar Outlook" }],
  calendar: [{ id: "calendar", label: "Testar Google Calendar" }],
};

function CopyField({ label, value, toast }: { label: string; value: string; toast: (t: string) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex gap-2">
        <Input readOnly value={value} className="font-mono text-xs" />
        <Button variant="ghost" onClick={() => { navigator.clipboard.writeText(value); toast("Copiado!"); }}><Copy className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}

function Group({ group, defs, values, urls, toast, onSaved }: any) {
  const [form, setForm] = useState<Record<string, string>>(() => Object.fromEntries(defs.map((d: any) => [d.key, values[d.key]?.value ?? ""])));
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setBusy("save");
    try {
      const r = await apiFetch<any>("/api/settings", { method: "POST", json: { values: form } });
      setForm(Object.fromEntries(defs.map((d: any) => [d.key, r.values[d.key]?.value ?? ""])));
      toast("Configurações salvas com segurança.");
      onSaved(r.values);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function test(target: string) {
    setBusy(target); setResult(null);
    try { const r = await apiFetch<any>("/api/settings/test", { method: "POST", json: { target } }); setResult({ ok: true, text: r.message }); }
    catch (e) { setResult({ ok: false, text: (e as Error).message }); } finally { setBusy(null); }
  }

  const PRIMARY: Record<string, string[]> = { ai: ["OPENAI_API_KEY", "GEMINI_API_KEY"], asaas: ["ASAAS_API_KEY"], meta: ["META_ACCESS_TOKEN"], email: ["GMAIL_APP_PASSWORD", "MS_REFRESH_TOKEN"], calendar: ["GOOGLE_REFRESH_TOKEN", "GOOGLE_SERVICE_ACCOUNT_JSON"] };
  const primary = PRIMARY[group.id];
  const configured = primary ? primary.some((k) => values[k]?.set) : null;
  return (
    <Card title={<span id={group.id}>{group.title}</span>} icon={<KeyRound className="h-4 w-4" />} actions={configured === null ? null : configured ? <Badge tone="ok">conectado</Badge> : <Badge>pendente</Badge>}>
      <p className="mb-4 text-xs text-muted">{group.description}</p>
      <div className="grid gap-3 md:grid-cols-2">
        {defs.map((d: any) => (
          <div key={d.key} className={d.type === "textarea" || d.key === "GOOGLE_SERVICE_ACCOUNT_JSON" ? "md:col-span-2" : ""}>
            <Label>{d.label} {values[d.key]?.set && d.type === "password" && <CheckCircle2 className="ml-1 inline h-3 w-3 text-ok" />}</Label>
            {d.type === "select" ? (
              <Select value={form[d.key]} onChange={(e) => setForm({ ...form, [d.key]: e.target.value })}>
                {d.options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            ) : d.type === "textarea" || d.key === "GOOGLE_SERVICE_ACCOUNT_JSON" ? (
              <Textarea rows={3} value={form[d.key]} placeholder={d.placeholder} onChange={(e) => setForm({ ...form, [d.key]: e.target.value })} onFocus={(e) => d.type === "password" && e.target.value.includes("••") && setForm({ ...form, [d.key]: "" })} />
            ) : (
              <Input type={d.type === "password" ? "password" : "text"} autoComplete="off" value={form[d.key]} placeholder={d.placeholder || d.default}
                onFocus={(e) => d.type === "password" && e.target.value.includes("••") && setForm({ ...form, [d.key]: "" })}
                onBlur={(e) => d.type === "password" && !e.target.value && values[d.key]?.set && setForm({ ...form, [d.key]: values[d.key].value })}
                onChange={(e) => setForm({ ...form, [d.key]: e.target.value })} />
            )}
            {d.help && <p className="mt-1 text-[11px] text-muted">{d.help}</p>}
          </div>
        ))}
      </div>

      {group.id === "asaas" && <div className="mt-4"><CopyField label="URL do webhook (Asaas > Integrações > Webhooks)" value={urls.asaasWebhook} toast={toast} /></div>}
      {group.id === "meta" && <div className="mt-4"><CopyField label="Callback URL do webhook (App Meta > Webhooks > Instagram)" value={urls.instagramWebhook} toast={toast} /></div>}
      {group.id === "email" && (
        <div className="mt-4 space-y-3 rounded-lg border border-line bg-bg/40 p-3">
          <CopyField label="Redirect URI para cadastrar no Azure (App registrations > Authentication > Web)" value={urls.microsoftRedirect} toast={toast} />
          <a href="/api/oauth/microsoft/start"><Button variant="ghost" type="button"><Link2 className="h-4 w-4" /> Conectar Outlook (salve Client ID/Secret antes)</Button></a>
        </div>
      )}
      {group.id === "calendar" && (
        <div className="mt-4 space-y-3 rounded-lg border border-line bg-bg/40 p-3">
          <CopyField label="Redirect URI autorizado (Google Cloud > Credenciais > Cliente OAuth Web)" value={urls.googleRedirect} toast={toast} />
          <a href="/api/oauth/google/start"><Button variant="ghost" type="button"><Link2 className="h-4 w-4" /> Conectar Google Calendar (salve Client ID/Secret antes)</Button></a>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={save} loading={busy === "save"}><Save className="h-4 w-4" /> Salvar</Button>
        {(TESTS[group.id] ?? []).map((t) => (
          <Button key={t.id} variant="ghost" onClick={() => test(t.id)} loading={busy === t.id}><PlugZap className="h-4 w-4" /> {t.label}</Button>
        ))}
      </div>
      {result && <p className={`mt-3 text-sm ${result.ok ? "text-ok" : "text-bad"}`}>{result.ok ? "✓ " : "✗ "}{result.text}</p>}
    </Card>
  );
}

function Account({ toast }: { toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [f, setF] = useState({ current: "", next: "", email: "" });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try { await apiFetch("/api/auth/password", { method: "POST", json: { current: f.current, next: f.next || undefined, email: f.email || undefined } }); toast("Conta atualizada."); setF({ current: "", next: "", email: "" }); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Card title="Minha conta (login)" icon={<ShieldCheck className="h-4 w-4" />}>
      <div className="grid gap-3 md:grid-cols-3">
        <div><Label>Senha atual</Label><Input type="password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></div>
        <div><Label>Nova senha</Label><Input type="password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} placeholder="mín. 8 caracteres" /></div>
        <div><Label>Novo e-mail de login (opcional)</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
      </div>
      <Button className="mt-3" onClick={save} loading={busy} disabled={!f.current}><Save className="h-4 w-4" /> Atualizar</Button>
    </Card>
  );
}

export default function Page() {
  const { data, error, loading, setData } = useApi<any>("/api/settings");
  const { toast, node } = useToast();
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("ok")) toast(sp.get("ok")!);
    if (sp.get("erro")) toast(sp.get("erro")!, "bad");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      {node}
      <PageHeader title="Configurações e Conexões" subtitle="Chaves salvas no banco com criptografia AES-256. Valores secretos nunca são exibidos completos." />
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="xl:col-span-2"><Account toast={toast} /></div>
          {data.groups.map((g: any) => (
            <Group key={g.id} group={g} defs={data.defs.filter((d: any) => d.group === g.id)} values={data.values} urls={data.urls} toast={toast} onSaved={(values: any) => setData({ ...data, values })} />
          ))}
        </div>
      )}
    </>
  );
}
