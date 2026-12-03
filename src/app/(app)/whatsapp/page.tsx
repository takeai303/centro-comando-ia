"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, QrCode, Unplug, CheckCircle2, Loader2, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Button, Card, ErrorBox, Loading, useToast } from "@/components/ui";

type Status = { state: "open" | "connecting" | "close" | "none"; qr?: string; pairingCode?: string };

export default function Page() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"qr" | "off" | null>(null);
  const [polling, setPolling] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const { toast, node } = useToast();

  const load = useCallback(async (qr = false) => {
    try {
      const s = await apiFetch<Status>(`/api/whatsapp/status${qr ? "?qr=1" : ""}`);
      setStatus((prev) => ({ ...s, qr: s.qr ?? (s.state === "open" ? undefined : prev?.qr) }));
      setError(null);
      return s;
    } catch (e) {
      setError((e as Error).message);
      return null;
    }
  }, []);

  useEffect(() => { load(false); }, [load]);

  // Atualiza o QR e o status em tempo real até conectar
  useEffect(() => {
    if (!polling) return;
    let n = 0;
    timer.current = setInterval(async () => {
      n++;
      const s = await load(n % 7 === 0); // QR do WhatsApp expira; renova a cada ~20s
      if (s?.state === "open") {
        setPolling(false);
        toast("WhatsApp conectado com sucesso! ✅");
      }
      if (n > 100) setPolling(false);
    }, 3000);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [polling, load, toast]);

  async function generate() {
    setBusy("qr");
    setError(null);
    try {
      const s = await apiFetch<Status>("/api/whatsapp/connect", { method: "POST" });
      setStatus(s);
      if (s.state !== "open") setPolling(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  async function disconnect() {
    if (!confirm("Desconectar o WhatsApp desta clínica?")) return;
    setBusy("off");
    try {
      await apiFetch("/api/whatsapp/disconnect", { method: "POST" });
      toast("WhatsApp desconectado.");
      await load(false);
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setBusy(null);
    }
  }

  const connected = status?.state === "open";
  return (
    <>
      {node}
      <PageHeader title="Conexão WhatsApp" subtitle="Conecte o WhatsApp da clínica em 1 clique. A IA passa a responder os pacientes e a alimentar o CRM automaticamente." />
      <div className="grid gap-4 lg:grid-cols-[420px_1fr]">
        <Card title="Status" icon={<MessageCircle className="h-4 w-4" />}>
          {!status && !error ? <Loading /> : (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg border border-line bg-bg/40 p-3">
                <span className={`h-3 w-3 rounded-full ${connected ? "bg-ok" : "bg-muted/50"}`} />
                <b className={connected ? "text-ok" : "text-muted"}>{connected ? "Conectado" : "Desconectado"}</b>
                {polling && !connected && <span className="ml-auto flex items-center gap-1 text-xs text-muted"><Loader2 className="h-3 w-3 animate-spin" /> aguardando leitura</span>}
              </div>
              {error && <ErrorBox error={error} />}
              {connected ? (
                <Button variant="danger" onClick={disconnect} loading={busy === "off"}><Unplug className="h-4 w-4" /> Desconectar</Button>
              ) : (
                <Button onClick={generate} loading={busy === "qr"} className="w-full py-3"><QrCode className="h-5 w-5" /> Gerar QR Code</Button>
              )}
            </div>
          )}
        </Card>
        <Card title={connected ? "Tudo pronto" : "Escaneie com o celular da clínica"} icon={connected ? <CheckCircle2 className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}>
          {connected ? (
            <p className="text-sm text-muted">O WhatsApp está conectado. As novas conversas aparecem no <b className="text-ink">CRM Kanban</b> e a IA responde conforme o <b className="text-ink">Treinamento & Comando da IA</b>.</p>
          ) : status?.qr ? (
            <div className="flex flex-col items-center gap-4 md:flex-row md:items-start">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={status.qr.startsWith("data:") ? status.qr : `data:image/png;base64,${status.qr}`} alt="QR Code WhatsApp" className="h-64 w-64 rounded-xl bg-white p-2" />
              <ol className="list-decimal space-y-2 pl-5 text-sm text-muted">
                <li>Abra o <b className="text-ink">WhatsApp</b> no celular da clínica.</li>
                <li>Toque em <b className="text-ink">Mais opções (⋮)</b> ou <b className="text-ink">Configurações</b> → <b className="text-ink">Aparelhos conectados</b>.</li>
                <li>Toque em <b className="text-ink">Conectar um aparelho</b> e aponte a câmera para este QR Code.</li>
                {status.pairingCode && <li>Ou use o código: <b className="font-mono text-accent">{status.pairingCode}</b></li>}
              </ol>
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-muted">Clique em <b className="text-ink">Gerar QR Code</b> para começar.</p>
          )}
        </Card>
      </div>
    </>
  );
}
