"use client";
// Botão que abre o vídeo real (acelerado, clique por clique) da captura do Google Maps
import { useState } from "react";
import { PlayCircle, X } from "lucide-react";

export function MapsTutorialVideo({ label = "Ver tutorial em vídeo", className = "" }: { label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1.5 rounded-lg bg-[#1FBF73] px-3 py-1.5 text-xs font-bold text-white shadow hover:opacity-90 ${className}`}>
        <PlayCircle className="h-3.5 w-3.5" /> {label}
      </button>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between text-white">
              <b className="text-sm">▶ Captura real no Google Maps: clique por clique (vídeo acelerado)</b>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-white/10" aria-label="Fechar"><X className="h-5 w-5" /></button>
            </div>
            <video src="/videos/tutoriais/maps-real.mp4" poster="/videos/tutoriais/maps-real.jpg" controls autoPlay playsInline className="aspect-video w-full rounded-2xl bg-black shadow-2xl" />
            <p className="mt-2 text-center text-xs text-white/70">Passo a passo escrito em <a href="/tutoriais#t-maps" className="underline">Tutoriais → Captura do Google Maps</a></p>
          </div>
        </div>
      )}
    </>
  );
}
