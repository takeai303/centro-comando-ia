"use client";
// Extrator oficial Google Meu Negócio (Places API New) – via Netlify Function google-places-search
import { useState } from "react";
import { Search, Star, Download, Globe, MapPin } from "lucide-react";
import { apiFetch, Button, Input, Label } from "@/components/ui";
import { cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Place = { placeId: string; name: string; address: string; phone: string; whatsapp: string; website: string; rating: number | null; ratingCount: number | null; category: string; hours: string[]; semSite: boolean; socialOnly: boolean; mobile: boolean };

async function search(nicho: string, cidade: string, pageToken?: string) {
  const json = { nicho, cidade, pageToken };
  try {
    // Netlify Function (produção); se não existir (ambiente local), usa a rota direta
    const r = await fetch("/.netlify/functions/google-places-search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(json), credentials: "include" });
    if (r.status !== 404) {
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? `Erro ${r.status}`);
      return d as { places: Place[]; nextPageToken: string | null };
    }
  } catch (e) { if (!(e instanceof TypeError)) throw e; }
  return apiFetch<{ places: Place[]; nextPageToken: string | null }>("/api/places/search", { method: "POST", json });
}

export function GooglePlacesSearch({ onImported, toast }: { onImported?: (r: any) => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [nicho, setNicho] = useState("");
  const [cidade, setCidade] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [onlyNoSite, setOnlyNoSite] = useState(false);
  const [busy, setBusy] = useState("");
  const [noKey, setNoKey] = useState(false);
  const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(`${nicho} em ${cidade}`)}`;

  async function run(more = false) {
    setBusy(more ? "more" : "search");
    try {
      const d = await search(nicho, cidade, more ? token ?? undefined : undefined);
      const list = more ? [...places, ...d.places.filter((p) => !places.some((x) => x.placeId === p.placeId))] : d.places;
      setPlaces(list);
      setToken(d.nextPageToken);
      setSel(new Set(list.filter((p) => p.semSite).map((p) => p.placeId)));
      if (!d.places.length) toast("Nenhuma empresa encontrada.", "bad");
    } catch (e) {
      const m = (e as Error).message;
      // Sem chave do Google Places: usa a extensão gratuita direto no Google Maps
      if (/places/i.test(m) && /configur|key|chave/i.test(m)) setNoKey(true); else toast(m, "bad");
    } finally { setBusy(""); }
  }
  async function importSel() {
    const chosen = places.filter((p) => sel.has(p.placeId));
    if (!chosen.length) return;
    setBusy("import");
    try {
      const r = await apiFetch<any>("/api/sites/import", { method: "POST", json: { places: chosen, cidade } });
      toast(`${r.total} empresas importadas: site criado no ar e lead na Prospecção ✅`);
      onImported?.(r);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }

  const shown = onlyNoSite ? places.filter((p) => p.semSite) : places;
  const semSite = places.filter((p) => p.semSite).length;
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <div><Label>Nicho</Label><Input value={nicho} onChange={(e) => setNicho(e.target.value)} placeholder="Ex.: pizzaria, dentista, barbearia" onKeyDown={(e) => e.key === "Enter" && run()} /></div>
        <div><Label>Cidade</Label><Input value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Ex.: Campinas SP" onKeyDown={(e) => e.key === "Enter" && run()} /></div>
        <div className="flex items-end"><Button onClick={() => run()} loading={busy === "search"} disabled={!nicho.trim() || !cidade.trim()}><Search className="h-4 w-4" /> Buscar no Google</Button></div>
      </div>
      {noKey && (
        <div className="rounded-xl border border-ok/40 bg-ok/10 p-3 text-sm">
          <p className="font-semibold">✅ Sem chave do Google? Use a extensão grátis:</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-xs">
            <li>Clique no botão abaixo: abre o Google Maps já pesquisando <b>{nicho} em {cidade}</b>.</li>
            <li>No Google Maps, clique no botão verde <b>Capturar</b> da extensão Scala AI (canto da tela).</li>
            <li>Os contatos caem sozinhos aqui na Prospecção, e quem não tem site já ganha a prévia.</li>
          </ol>
          <a href={mapsUrl} target="_blank" rel="noreferrer"><Button className="mt-2"><MapPin className="h-4 w-4" /> Abrir no Google Maps</Button></a>
        </div>
      )}
      {!!places.length && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <b>{places.length} empresas</b><span className="rounded-full bg-red-500/12 px-2 py-0.5 text-xs font-bold text-red-600">{semSite} sem site</span>
            <label className="ml-2 flex items-center gap-1.5 text-xs"><input type="checkbox" checked={onlyNoSite} onChange={(e) => setOnlyNoSite(e.target.checked)} /> mostrar só sem site</label>
            <button className="text-xs text-accent hover:underline" onClick={() => setSel(new Set(places.filter((p) => p.semSite).map((p) => p.placeId)))}>selecionar todos sem site</button>
            <button className="text-xs text-muted hover:underline" onClick={() => setSel(new Set())}>limpar</button>
            <Button className="ml-auto" onClick={importSel} loading={busy === "import"} disabled={!sel.size}><Download className="h-4 w-4" /> Importar {sel.size} com 1 clique</Button>
          </div>
          <div className="max-h-[50vh] overflow-auto rounded-xl border border-line">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-panel-2 text-left text-xs uppercase text-muted"><tr><th className="p-2"></th><th className="p-2">Nome</th><th className="p-2">Telefone</th><th className="p-2">Endereço</th><th className="p-2">Nota</th><th className="p-2">Avaliações</th><th className="p-2">Site</th></tr></thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.placeId} className={cn("border-t border-line", sel.has(p.placeId) && "bg-accent/8")}>
                    <td className="p-2"><input type="checkbox" checked={sel.has(p.placeId)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(p.placeId); else n.delete(p.placeId); setSel(n); }} /></td>
                    <td className="p-2"><b>{p.name}</b><div className="text-[11px] text-muted">{p.category}</div></td>
                    <td className="whitespace-nowrap p-2">{p.phone || <span className="text-muted">—</span>}{p.mobile && <span className="ml-1 text-[10px] text-accent">cel</span>}</td>
                    <td className="p-2 text-xs text-muted"><MapPin className="mr-0.5 inline h-3 w-3" />{p.address}</td>
                    <td className="p-2">{p.rating ? <span className="flex items-center gap-0.5 font-semibold"><Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />{p.rating.toLocaleString("pt-BR")}</span> : "—"}</td>
                    <td className="p-2">{p.ratingCount ?? "—"}</td>
                    <td className="p-2">{p.semSite ? <span className="whitespace-nowrap rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-extrabold text-white shadow">SEM SITE NO GOOGLE</span> : p.website ? <a href={p.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-accent"><Globe className="h-3 w-3" />{p.socialOnly ? "rede social" : "tem site"}</a> : <span className="text-xs text-muted">sem telefone</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {token && <div className="text-center"><Button variant="ghost" onClick={() => run(true)} loading={busy === "more"}>Carregar mais resultados</Button></div>}
        </>
      )}
    </div>
  );
}
