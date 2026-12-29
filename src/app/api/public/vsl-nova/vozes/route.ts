import { prisma } from "@/lib/db";
import { withOrg, withSystem } from "@/lib/context";

export const dynamic = "force-dynamic";

// Vitrine de vozes masculinas em português do Brasil (biblioteca do ElevenLabs) para o Diego escolher a voz da VSL.
// Usa só as prévias públicas das vozes: não gasta créditos.
export async function GET() {
  const org = (await withSystem(() => prisma.organization.findFirst({ where: { isMaster: true }, select: { id: true } })))?.id ?? "org_matriz";
  const key = await withOrg(org, async () => (await (await import("@/lib/settings")).getConfig()).ELEVENLABS_API_KEY);
  const esc = (s: string) => String(s ?? "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
  const groups: [string, string][] = [["Conversa natural e espontânea", "conversational"], ["Narração e vendas", "narrative_story"], ["Anúncios e social media", "social_media"]];
  const seen = new Set<string>();
  let body = "";
  for (const [title, uc] of groups) {
    const r = await fetch(`https://api.elevenlabs.io/v1/shared-voices?page_size=12&language=pt&gender=male&use_cases=${uc}&sort=trending`, { headers: { "xi-api-key": key || "" } }).catch(() => null);
    const list = (((await r?.json().catch(() => ({}))) as { voices?: { voice_id: string; name: string; description?: string; accent?: string; age?: string; preview_url?: string }[] })?.voices ?? []).filter((v) => v.preview_url && !seen.has(v.voice_id));
    list.forEach((v) => seen.add(v.voice_id));
    body += `<h2>${title}</h2>` + (list.length ? list.map((v) => `<div class="v"><b>${esc(v.name)}</b><small>${esc([v.accent, v.age].filter(Boolean).join(" · "))}</small><p>${esc((v.description || "").slice(0, 160))}</p><audio controls preload="none" src="${esc(v.preview_url!)}"></audio></div>`).join("") : "<p>Nenhuma voz encontrada.</p>");
  }
  return new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vozes para a VSL</title>
<style>body{font-family:system-ui,sans-serif;background:#f5f7fa;color:#1e2433;margin:0;padding:20px;max-width:760px;margin:auto}h1{font-size:22px}h2{font-size:17px;margin-top:28px;color:#2d60ff}.v{background:#fff;border:1px solid #e6eaf2;border-radius:16px;padding:14px;margin:10px 0}.v b{font-size:16px}.v small{display:block;color:#6b7a99}.v p{font-size:13px;color:#475569;margin:6px 0}audio{width:100%}</style></head>
<body><h1>Escolha a voz da VSL</h1><p>Vozes masculinas em português da biblioteca do ElevenLabs. Escute as prévias e me diga o <b>nome</b> da que você quer.</p>${body}</body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
