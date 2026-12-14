"use client";
// Postar no Instagram o criativo da Social Media: legenda com hashtags (gerada pela IA), agora ou agendado
import { useEffect, useState } from "react";
import { Instagram, RefreshCw, Send } from "lucide-react";
import { apiFetch, Button, Input, Label, Modal, Textarea } from "./ui";
import { BetaNotice, useMetaBeta } from "./BetaNotice";

/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
export function IgPostModal({ item, onClose, toast }: { item: { imageId: string; image: string; brief: string } | null; onClose: () => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [cap, setCap] = useState(""); const [at, setAt] = useState("");
  const [busy, setBusy] = useState("");
  const beta = useMetaBeta();
  const gen = async (brief: string) => {
    setBusy("cap");
    try { setCap((await apiFetch<{ caption: string }>("/api/specialists/caption", { method: "POST", json: { brief } })).caption); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  };
  useEffect(() => { if (item) { setCap(""); setAt(""); gen(item.brief); } }, [item?.imageId]); // eslint-disable-line react-hooks/exhaustive-deps
  const post = async () => {
    setBusy("post");
    try {
      const r = await apiFetch<any>("/api/specialists/post", { method: "POST", json: { imageId: item!.imageId, caption: cap, at: at ? new Date(at).toISOString() : undefined } });
      if (r.status === "error") throw new Error(r.error);
      toast(r.status === "published" ? "Publicado no Instagram!" : at ? "Post agendado. Acompanhe em Marketing → Reels & Instagram." : "Enviado: o Instagram está processando, sai em instantes.");
      onClose();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  };
  return (
    <Modal open={!!item} onClose={onClose} title="Postar no Instagram">
      {item && (
        <div className="space-y-3">
          <BetaNotice beta={beta} what="Postar no Instagram pelo painel" />
          <img src={item.image} alt="Criativo" className="mx-auto max-h-64 rounded-xl" />
          <div>
            <Label>Legenda com hashtags</Label>
            <Textarea rows={8} value={cap} onChange={(e) => setCap(e.target.value)} placeholder={busy === "cap" ? "A Bia está escrevendo a legenda…" : "Legenda do post"} />
            <Button size="sm" variant="ghost" className="mt-1" onClick={() => gen(item.brief)} loading={busy === "cap"}><RefreshCw className="h-3.5 w-3.5" /> Gerar outra legenda</Button>
          </div>
          <div><Label hint="vazio = postar agora">Agendar para</Label><Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></div>
          <Button onClick={post} loading={busy === "post"} disabled={!cap.trim() || busy === "cap" || beta.meta}>{at ? <Send className="h-4 w-4" /> : <Instagram className="h-4 w-4" />} {at ? "Agendar post" : "Postar agora"}</Button>
          <p className="text-[11px] text-muted">Publica no Instagram conectado ao painel. Precisa da permissão de publicar (Marketing → Reels & Instagram → Reconectar Instagram).</p>
        </div>
      )}
    </Modal>
  );
}
