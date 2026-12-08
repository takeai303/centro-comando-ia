"use client";
// Extensão grátis do Chrome que captura empresas do Google Maps direto para a Prospecção (sem chave do Google)
import { useState } from "react";
import { Download, RefreshCw, MapPin, GraduationCap } from "lucide-react";
import { apiFetch, Button } from "@/components/ui";
import { MapsTutorialVideo } from "@/components/MapsTutorialVideo";

export function MapsExtensionCard({ toast }: { toast: (m: string, t?: "ok" | "bad") => void }) {
  const [busy, setBusy] = useState("");
  async function download() {
    setBusy("dl");
    try {
      const r = await fetch("/api/prospect/maps-extension", { credentials: "include" });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Não foi possível baixar.");
      const blob = await r.blob();
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "scala-captura-maps.zip"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toast("Extensão baixada! Siga o tutorial para instalar no Chrome.");
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function regen() {
    if (!confirm("Gerar uma chave nova? A extensão instalada para de funcionar e você precisa baixar e instalar de novo.")) return;
    setBusy("rg");
    try { await apiFetch("/api/prospect/maps-extension", { method: "POST", json: { regenerate: true } }); toast("Chave nova gerada. Baixe a extensão de novo."); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  return (
    <div className="mb-4 rounded-2xl border-2 border-[#1FBF73]/40 bg-[#1FBF73]/5 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1FBF73] text-white"><MapPin className="h-5 w-5" /></span>
        <div className="min-w-[220px] flex-1">
          <b className="text-sm">Captura do Google Maps (grátis, sem chave do Google)</b>
          <p className="mt-0.5 text-xs text-muted">Instale a extensão no Chrome do seu computador, pesquise no Google Maps (ex.: “farmácia em Aracaju”) e clique em <b>Capturar</b>. Nome, telefone, nota e endereço caem aqui na Prospecção, e quem <b>não tem site</b> já ganha a prévia pronta para o disparo.</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={download} loading={busy === "dl"}><Download className="h-3.5 w-3.5" /> Baixar extensão</Button>
        <MapsTutorialVideo />
        <a href="/tutoriais#t-maps"><Button size="sm" variant="ghost"><GraduationCap className="h-3.5 w-3.5" /> Como instalar (passo a passo)</Button></a>
        <Button size="sm" variant="ghost" onClick={regen} loading={busy === "rg"}><RefreshCw className="h-3.5 w-3.5" /> Gerar chave nova</Button>
      </div>
      <p className="mt-2 text-[11px] text-muted">Funciona no computador (Chrome ou Edge). Dica: capture em lotes de até 100 empresas e com calma; buscas muito seguidas podem fazer o Google pedir verificação. A extensão também puxa até 6 fotos do perfil no Google para a prévia do site.</p>
      <p className="mt-1 rounded-lg bg-accent/10 p-2 text-[11px]">📱 <b>Pelo celular:</b> o Chrome do celular não aceita extensões. No celular use <b>Captar / Importar → Extrator CNPJ / CNAE</b>: ele traz o nome do dono, marca quem está sem site e tem o botão <b>Criar prévias de site + disparar</b>. Depois acompanhe em Clientes de Sites → Remessas.</p>
    </div>
  );
}
