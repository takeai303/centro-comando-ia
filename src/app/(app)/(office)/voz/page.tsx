"use client";
import { useState } from "react";
import Link from "next/link";
import { AudioLines, Sparkles, Download, Wand2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button, Card, ErrorBox, Label, Textarea } from "@/components/ui";

export default function Page() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"texto" | "ia">("texto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audio, setAudio] = useState<{ url: string; text: string }[]>([]);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/voice/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, ai: mode === "ia" }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Erro ${res.status}`);
      const blob = await res.blob();
      const spoken = decodeURIComponent(res.headers.get("X-Text") || "") || text;
      setAudio([{ url: URL.createObjectURL(blob), text: spoken }, ...audio]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Voz & Áudio IA" subtitle="Transforme textos e respostas da IA em áudio MP3 com a voz configurada (ElevenLabs)." />
      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Card title="Gerar áudio" icon={<AudioLines className="h-4 w-4" />}>
          <div className="mb-3 flex gap-2">
            <button onClick={() => setMode("texto")} className={`rounded-lg border px-3 py-1.5 text-sm ${mode === "texto" ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted"}`}>Ler meu texto</button>
            <button onClick={() => setMode("ia")} className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm ${mode === "ia" ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted"}`}><Wand2 className="h-3.5 w-3.5" /> IA escreve e narra</button>
          </div>
          <Label>{mode === "texto" ? "Texto para narrar" : "O que a IA deve falar"}</Label>
          <Textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === "texto" ? "Olá! Obrigado pelo contato..." : "Ex.: áudio de 20 segundos lembrando o cliente do pagamento que vence amanhã, tom gentil"} />
          <Button className="mt-3" onClick={generate} loading={busy} disabled={!text.trim()}><Sparkles className="h-4 w-4" /> Gerar MP3</Button>
          {error && <div className="mt-3"><ErrorBox error={error} /></div>}
          <p className="mt-3 text-xs text-muted">Chave, voz e modelo ficam em <Link href="/configuracoes#voice" className="text-accent hover:underline">Configurações → ElevenLabs</Link>.</p>
        </Card>
        <Card title="Áudios gerados" icon={<AudioLines className="h-4 w-4" />}>
          {!audio.length ? <p className="py-6 text-center text-sm text-muted">Os áudios desta sessão aparecem aqui.</p> : (
            <ul className="space-y-3">
              {audio.map((a, i) => (
                <li key={a.url} className="rounded-lg border border-line bg-panel-2/40 p-3">
                  <p className="mb-2 line-clamp-3 text-xs text-muted">{a.text}</p>
                  <div className="flex items-center gap-2">
                    <audio controls src={a.url} className="h-9 flex-1" />
                    <a href={a.url} download={`audio-${audio.length - i}.mp3`}><Button variant="ghost" size="sm"><Download className="h-3.5 w-3.5" /></Button></a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
