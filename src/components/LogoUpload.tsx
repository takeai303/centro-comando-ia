"use client";
import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "./ui";

// Lê a imagem, reduz para no máx. 512px e devolve data URL (PNG preserva transparência)
async function toDataUrl(file: File): Promise<string> {
  if (file.type === "image/svg+xml") {
    return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); });
  }
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 512 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}

export function LogoUpload({ value, onChange }: { value: string | null; onChange: (dataUrl: string | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-16 w-32 items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-bg/50 p-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value ? <img src={value} alt="logo" className="max-h-full max-w-full object-contain" /> : <span className="text-[11px] text-muted">sem logo</span>}
      </div>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        setErr(null);
        try {
          const url = await toDataUrl(f);
          if (url.length > 700_000) throw new Error("Imagem muito grande.");
          onChange(url);
        } catch (er) {
          setErr((er as Error).message || "Não foi possível ler a imagem.");
        }
      }} />
      <div className="flex flex-col gap-1.5">
        <Button type="button" size="sm" variant="ghost" onClick={() => ref.current?.click()}><ImagePlus className="h-3.5 w-3.5" /> {value ? "Trocar logo" : "Enviar logo"}</Button>
        {value && <Button type="button" size="sm" variant="danger" onClick={() => onChange(null)}><Trash2 className="h-3.5 w-3.5" /> Remover</Button>}
        {err && <span className="text-[11px] text-bad">{err}</span>}
      </div>
    </div>
  );
}
