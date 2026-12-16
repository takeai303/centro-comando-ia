"use client";
// Prévia de uma página (ou da conversa) do funil em tamanho real, no computador ou no celular
import { useState } from "react";
import { ExternalLink, Laptop, Pencil, Smartphone } from "lucide-react";
import { Button, Modal } from "@/components/ui";

export function PreviewModal({ title, src, onClose, onEdit, phone }: { title: string; src: string; onClose: () => void; onEdit?: () => void; phone?: boolean }) {
  const [mobile, setMobile] = useState(!!phone);
  return (
    <Modal open full title={title} onClose={onClose}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-line p-0.5">
          <button onClick={() => setMobile(false)} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs ${!mobile ? "bg-panel-2 font-bold" : "text-muted"}`}><Laptop className="h-3.5 w-3.5" /> Computador</button>
          <button onClick={() => setMobile(true)} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs ${mobile ? "bg-panel-2 font-bold" : "text-muted"}`}><Smartphone className="h-3.5 w-3.5" /> Celular</button>
        </div>
        <div className="ml-auto flex gap-2">
          <a href={src} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="h-3.5 w-3.5" /> Abrir</Button></a>
          {onEdit && <Button size="sm" onClick={onEdit}><Pencil className="h-3.5 w-3.5" /> Editar página</Button>}
        </div>
      </div>
      <div className="flex justify-center rounded-xl bg-slate-100 p-2">
        <iframe key={`${src}${mobile}`} src={src} title={title} className="rounded-lg border border-slate-200 bg-white" style={{ width: mobile ? 390 : "100%", height: "72vh" }} />
      </div>
    </Modal>
  );
}

// Miniatura de uma página (iframe reduzido, sem clique)
export function PageThumb({ src, width = 230, height = 156 }: { src: string; width?: number; height?: number }) {
  const k = width / 1280;
  return <iframe src={src} title="prévia" loading="lazy" tabIndex={-1} className="pointer-events-none absolute left-0 top-0 origin-top-left border-0" style={{ width: 1280, height: height / k, transform: `scale(${k})` }} />;
}
