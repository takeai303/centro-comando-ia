"use client";
// Mapa real (OpenStreetMap + Leaflet, sem chave) com os negócios da remessa: pino por empresa, cor pela oportunidade
import { useEffect, useRef, useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global { interface Window { L?: any } }

let loading: Promise<any> | null = null;
function loadLeaflet(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject();
  if (window.L) return Promise.resolve(window.L);
  if (!loading) loading = new Promise((res, rej) => {
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(css);
    const js = document.createElement("script");
    js.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    js.onload = () => res(window.L); js.onerror = rej;
    document.head.appendChild(js);
  });
  return loading;
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function SitesMap({ sites, onPick }: { sites: any[]; onPick?: (s: any) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const [err, setErr] = useState(false);
  const pts = sites.filter((s) => s.lat != null && s.lng != null);

  useEffect(() => {
    let off = false;
    loadLeaflet().then((L) => {
      if (off || !el.current) return;
      if (!map.current) {
        map.current = L.map(el.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
        L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", { attribution: "© OpenStreetMap © CARTO", maxZoom: 19 }).addTo(map.current);
      }
      const m = map.current;
      m.eachLayer((l: any) => { if (l.options?.pane === "markerPane" || l instanceof L.CircleMarker) m.removeLayer(l); });
      const group: any[] = [];
      for (const s of pts) {
        const color = s.status === "active" ? "#22c55e" : s.contactedAt ? "#38bdf8" : (s.score ?? 0) >= 70 ? "#f59e0b" : "#eab308";
        const mk = L.circleMarker([s.lat, s.lng], { radius: 9, color: "#0b1220", weight: 2, fillColor: color, fillOpacity: 0.95 }).addTo(m);
        mk.bindTooltip(`<b>${String(s.name).replace(/</g, "")}</b><br>${s.setup ? `Criação ${brl(s.setup)} + mensal` : "Só mensalidade"}${s.rating ? ` · ⭐ ${s.rating}` : ""}`, { direction: "top", offset: [0, -8] });
        if (onPick) mk.on("click", () => onPick(s));
        group.push([s.lat, s.lng]);
      }
      if (group.length) m.fitBounds(group, { padding: [30, 30], maxZoom: 15 });
      setTimeout(() => m.invalidateSize(), 50);
    }).catch(() => setErr(true));
    return () => { off = true; };
  }, [pts.length, sites]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);

  if (!pts.length) return <div className="flex h-64 items-center justify-center rounded-2xl border border-line bg-bg/50 p-4 text-center text-sm text-muted">Os negócios desta remessa ainda não têm localização. Capture de novo com a extensão (versão 1.3) para ver os pinos no mapa.</div>;
  if (err) return <div className="flex h-64 items-center justify-center rounded-2xl border border-line text-sm text-muted">Não foi possível carregar o mapa agora.</div>;
  return <div ref={el} className="h-[360px] w-full overflow-hidden rounded-2xl border border-line" />;
}
