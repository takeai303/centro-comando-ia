// Vídeo cinematográfico do site gerado por IA (OpenAI – modelo de vídeo): produto em movimento,
// ex.: pizza sendo levantada com o queijo derretendo, hambúrguer com ingredientes voando, fumaça subindo.
// O vídeo fica guardado no painel (em partes) e entra no topo do site em loop.
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig } from "./settings";
import { nicheOf } from "./site-ai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const SCENES: Record<string, string> = {
  pizzaria: "a hot pizza slice being slowly lifted from the whole pizza, long strings of melted mozzarella stretching, steam rising, basil and tomato pieces floating in the air",
  hamburgueria: "a gourmet burger with ingredients exploding upward in slow motion, melted cheese dripping, lettuce, tomato and onion rings floating, sauce splashing, smoke rising",
  lanchonete: "a golden crispy pastel being broken in half, cheese stretching, crumbs flying in slow motion",
  restaurante: "a beautifully plated dish with sauce being poured in slow motion, steam rising, herbs falling gently",
  japones: "sushi pieces floating and rotating in the air, salmon slices, sesame seeds and soy sauce drops flying in slow motion",
  acai: "a creamy acai bowl with fresh strawberries, banana slices, granola and condensed milk falling in slow motion, fruits splashing",
  padaria: "a golden crusty bread being torn apart, steam rising, flour dust floating in warm light",
  cafeteria: "espresso pouring into a cup with latte art forming, coffee beans flying, steam rising in slow motion",
  churrascaria: "a juicy picanha steak on the grill with flames rising, coarse salt falling, meat being sliced in slow motion",
  confeitaria: "a chocolate cake with chocolate syrup dripping slowly, strawberries falling, sugar sparkles floating",
  barbearia: "a barber finishing a sharp fade haircut, hair clippings flying in slow motion, warm moody barbershop lighting",
  salao: "glossy healthy hair swinging in slow motion with light reflections, elegant salon",
  unhas: "elegant hand with glossy perfect nail polish, nail polish drops floating, soft pink light",
  estetica: "serene skincare treatment, cream texture swirling in slow motion, soft golden light",
  academia: "athlete lifting weights in slow motion, chalk dust exploding in the air, dramatic gym lighting",
  pilates: "graceful pilates movement on a reformer, smooth slow motion, bright minimalist studio",
  tatuagem: "tattoo machine drawing fine black lines on skin in macro, ink detail, moody studio light",
  lavajato: "thick snow foam sliding down a glossy black car, water droplets flying in slow motion",
  oficina: "car engine parts assembling themselves in slow motion, sparks, dramatic garage lighting",
  celular: "a smartphone exploded view, screen and components floating apart and reassembling in slow motion",
  odontologia: "a bright confident smile, clean modern dental clinic, soft light, slow camera move",
  imobiliaria: "slow cinematic camera flying through a luxury modern house at golden hour, from exterior into the living room",
  petshop: "a happy dog shaking water in slow motion after a bath, droplets sparkling",
};

function prompt(site: { name: string; niche: string; category: string }, extra = "") {
  const niche = nicheOf(site.niche, site.category);
  const scene = SCENES[niche.id] ?? `cinematic slow motion scene that clearly shows a ${niche.id === "outro" && site.category ? site.category : niche.label} business (its products, environment and service), elegant camera movement`;
  return `Ultra-realistic cinematic commercial video, ${scene}. Dark premium background, dramatic studio lighting, shallow depth of field, slow smooth camera movement, 4K food/advertising look. No text, no logos, no people's faces in close-up. ${extra}`.trim();
}

async function openai(path: string, init: RequestInit & { raw?: boolean } = {}) {
  const cfg = await getConfig();
  if (!cfg.OPENAI_API_KEY) throw new Error("Cadastre a chave da OpenAI em Configurações de IA para gerar vídeos.");
  const res = await fetch(`https://api.openai.com/v1${path}`, { ...init, headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(60000) });
  if (init.raw) { if (!res.ok) throw new Error(`OpenAI vídeo: ${res.status}`); return res; }
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = String(data.error?.message ?? res.statusText);
    if (/does not exist|not have access|model_not_found|restricted|not allowed/i.test(m)) throw new Error("Sua chave da OpenAI ainda não tem acesso ao modelo de vídeo (sora-2). Libere em platform.openai.com → Settings → Limits (e Verify Organization, se pedir).");
    if (/billing|quota|insufficient/i.test(m)) throw new Error("Sem créditos na OpenAI para gerar vídeo. Recarregue em platform.openai.com → Billing.");
    throw new Error(`OpenAI vídeo: ${m}`);
  }
  return data;
}

export async function startSiteVideo(siteId: string, extra = "") {
  const site = await prisma.siteClient.findFirstOrThrow({ where: { id: siteId, organizationId: currentOrgId() } });
  const form = new FormData();
  form.set("model", "sora-2");
  form.set("prompt", prompt(site, extra));
  form.set("seconds", "8");
  form.set("size", "1280x720");
  const job = await openai("/videos", { method: "POST", body: form });
  const c = (site.content ?? {}) as Record<string, unknown>;
  await prisma.siteClient.update({ where: { id: siteId }, data: { content: { ...c, videoJob: { id: job.id, at: new Date().toISOString() } } as never } });
  return { status: "pending", progress: 0 };
}

// Consulta o andamento; quando termina, baixa o vídeo, guarda no painel e coloca no topo do site
export async function siteVideoStatus(siteId: string) {
  const site = await prisma.siteClient.findFirstOrThrow({ where: { id: siteId, organizationId: currentOrgId() } });
  const c = (site.content ?? {}) as Record<string, any>;
  const job = c.videoJob as { id: string } | undefined;
  if (!job?.id) return { status: c.heroVideo ? "ready" : "none", url: c.heroVideo ?? "" };
  const j = await openai(`/videos/${job.id}`);
  if (j.status === "failed" || j.error) {
    await prisma.siteClient.update({ where: { id: siteId }, data: { content: { ...c, videoJob: null } as never } });
    throw new Error(`A IA não conseguiu gerar o vídeo: ${j.error?.message ?? "tente de novo com outra descrição"}`);
  }
  if (j.status !== "completed") return { status: "pending", progress: Number(j.progress ?? 0) };
  const res = await openai(`/videos/${job.id}/content`, { raw: true }) as Response;
  const buf = Buffer.from(await res.arrayBuffer());
  const organizationId = currentOrgId();
  const media = await prisma.productMedia.create({ data: { organizationId, productId: `site:${siteId}`, kind: "video", mime: "video/mp4", name: `${site.name}-ia.mp4`, size: buf.length, chunks: 0, ready: false } });
  const CH = 2 * 1024 * 1024;
  let idx = 0;
  for (let o = 0; o < buf.length; o += CH) await prisma.mediaChunk.create({ data: { organizationId, mediaId: media.id, idx: idx++, data: buf.subarray(o, o + CH).toString("base64") } });
  await prisma.productMedia.update({ where: { id: media.id }, data: { chunks: idx, ready: true } });
  const url = `/api/public/media/${media.id}`;
  await prisma.siteClient.update({ where: { id: siteId }, data: { content: { ...c, heroVideo: url, videoJob: null } as never } });
  return { status: "ready", url };
}

export async function removeSiteVideo(siteId: string) {
  const site = await prisma.siteClient.findFirstOrThrow({ where: { id: siteId, organizationId: currentOrgId() } });
  const c = (site.content ?? {}) as Record<string, unknown>;
  await prisma.siteClient.update({ where: { id: siteId }, data: { content: { ...c, heroVideo: "", videoJob: null } as never } });
  return { status: "none" };
}

// Todo site precisa ter vídeo do tema: se o ramo não tem vídeo pronto na biblioteca nem chave Pexels,
// gera o vídeo com IA na criação (roda em segundo plano; o cron baixa quando ficar pronto).
export async function ensureThemeVideo(siteId: string) {
  const { libraryVideos } = await import("./video-library");
  const { getMasterConfig } = await import("./settings");
  const site = await prisma.siteClient.findFirst({ where: { id: siteId, organizationId: currentOrgId() } });
  if (!site) return "skip";
  const c = (site.content ?? {}) as any;
  if (c.heroVideo || c.videoFile || c.videoJob) return "has";
  if (libraryVideos(nicheOf(site.niche, site.category).id).length) return "library";
  const cfg = await getConfig();
  if (cfg.PEXELS_API_KEY || (await getMasterConfig().catch(() => ({} as any))).PEXELS_API_KEY) return "pexels";
  await startSiteVideo(siteId);
  return "ai";
}

// Cron: baixa os vídeos de IA que ficaram prontos
export async function runSiteVideos() {
  const { withSystem, withOrg } = await import("./context");
  const rows = await withSystem(() => prisma.$queryRaw<{ id: string; organizationId: string }[]>`SELECT id, "organizationId" FROM "SiteClient" WHERE content->'videoJob'->>'id' IS NOT NULL LIMIT 10`);
  let done = 0;
  for (const r of rows) {
    const st: any = await withOrg(r.organizationId, () => siteVideoStatus(r.id)).catch(() => null);
    if (st?.status === "ready" || st?.url) done++;
  }
  return { pending: rows.length, done };
}
