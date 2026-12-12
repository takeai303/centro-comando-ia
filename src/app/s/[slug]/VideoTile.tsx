"use client";
// Vídeo em loop (sem som) que tenta várias versões; se nenhuma abrir, mostra a foto no lugar
import { useState } from "react";

export function VideoTile({ sources, poster, fallback, className = "" }: { sources: string[]; poster?: string; fallback?: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed || !sources.length) return <div className={`bg-cover bg-center ${className}`} style={{ backgroundImage: fallback ? `url("${fallback}")` : undefined }} />;
  return (
    <video autoPlay loop muted playsInline preload="metadata" poster={fallback || poster} className={`object-cover ${className}`}
      onError={() => setFailed(true)}>
      {sources.map((s, i) => <source key={i} src={s} type="video/mp4" onError={i === sources.length - 1 ? () => setFailed(true) : undefined} />)}
    </video>
  );
}
