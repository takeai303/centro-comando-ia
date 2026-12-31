// Gamma (gamma.app): e-books e apresentações diagramados pela API oficial do Gamma.
// O painel manda o conteúdo, o Gamma monta o design e devolve o PDF; o PDF fica guardado no painel
// (o link de download do Gamma expira em cerca de 1 semana e não deve ser compartilhado).
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig } from "./settings";
import type { Ebook } from "./ebook";

const BASE = "https://public-api.gamma.app/v1.0";

async function call(key: string, path: string, init?: RequestInit) {
  const r = await fetch(`${BASE}${path}`, { ...init, headers: { "X-API-KEY": key, "Content-Type": "application/json", ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(60_000) });
  const txt = await r.text();
  let j: any = {}; try { j = JSON.parse(txt); } catch { /* resposta sem JSON */ } // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!r.ok) {
    const msg = j?.message || j?.error?.message || txt.slice(0, 200);
    if (r.status === 401 || r.status === 403) throw new Error(`Gamma: chave recusada (${r.status}). Confira a chave do Gamma em Configurações.`);
    if (r.status === 402) throw new Error("Gamma: sem créditos no seu plano do Gamma.");
    throw new Error(`Gamma (${r.status}): ${msg}`);
  }
  return j;
}

// Testa a chave sem gastar crédito: lista os temas da conta
export async function testGamma() {
  const cfg = await getConfig();
  if (!cfg.GAMMA_API_KEY) throw new Error("A chave do Gamma não está salva em Configurações.");
  const j = await call(cfg.GAMMA_API_KEY, "/themes?limit=50");
  const list = (Array.isArray(j) ? j : j.data ?? j.themes ?? []) as { id?: string; name?: string }[];
  return `Gamma conectado! A chave funciona${list.length ? ` e a conta tem ${list.length} tema(s) (ex.: ${list.slice(0, 3).map((t) => t.name).filter(Boolean).join(", ")})` : ""}.`;
}

export async function gammaEnabled() { return Boolean((await getConfig()).GAMMA_API_KEY); }

export type GammaOut = { gammaUrl?: string; pdfMediaId?: string; pdfUrl?: string; credits?: { deducted?: number; remaining?: number } };

// Gera no Gamma e espera ficar pronto (consulta a cada 5 s, até ~6 min)
export async function gammaGenerate(o: { inputText: string; format?: "document" | "presentation" | "social" | "webpage"; title?: string; numCards?: number; textMode?: "preserve" | "generate" | "condense"; dimensions?: string; images?: string; instructions?: string; exportAs?: "pdf" | "pptx"; doing?: (t: string) => Promise<void> }): Promise<GammaOut> {
  const cfg = await getConfig();
  if (!cfg.GAMMA_API_KEY) throw new Error("Cadastre a chave do Gamma em Configurações.");
  const body: Record<string, unknown> = {
    inputText: o.inputText.slice(0, 390_000),
    textMode: o.textMode ?? "preserve",
    format: o.format ?? "document",
    cardSplit: "inputTextBreaks",
    exportAs: o.exportAs ?? "pdf",
    textOptions: { language: "pt-br" },
    imageOptions: { source: o.images ?? (cfg.GAMMA_IMAGES || "aiGenerated") },
    cardOptions: { dimensions: o.dimensions ?? "a4" },
    ...(o.title ? { title: o.title.slice(0, 120) } : {}),
    ...(o.numCards ? { numCards: o.numCards } : {}),
    ...(o.instructions ? { additionalInstructions: o.instructions.slice(0, 4900) } : {}),
    ...(cfg.GAMMA_THEME_ID ? { themeId: cfg.GAMMA_THEME_ID } : {}),
  };
  const start = await call(cfg.GAMMA_API_KEY, "/generations", { method: "POST", body: JSON.stringify(body) });
  const id = start.generationId as string;
  if (!id) throw new Error("O Gamma não começou a gerar.");
  for (let i = 0; i < 75; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const s = await call(cfg.GAMMA_API_KEY, `/generations/${id}`);
    if (s.status === "failed") throw new Error(`Gamma: ${s.error?.message || "não conseguiu gerar"}`);
    if (s.status === "completed") {
      const out: GammaOut = { gammaUrl: s.gammaUrl, credits: s.credits };
      if (s.exportUrl) {
        await o.doing?.("Baixando o arquivo pronto do Gamma...");
        const r = await fetch(s.exportUrl, { signal: AbortSignal.timeout(120_000) });
        if (r.ok) {
          const buf = Buffer.from(await r.arrayBuffer());
          const mime = (o.exportAs ?? "pdf") === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.presentationml.presentation";
          out.pdfMediaId = await saveFile(buf, mime, `${(o.title || "gamma").replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 60) || "gamma"}.${o.exportAs ?? "pdf"}`);
          out.pdfUrl = `/api/public/media/${out.pdfMediaId}`;
        }
      }
      return out;
    }
    if (i % 4 === 0) await o.doing?.("O Gamma está diagramando...");
  }
  throw new Error("O Gamma demorou demais para responder. Tente de novo.");
}

async function saveFile(buf: Buffer, mime: string, name: string) {
  const org = currentOrgId();
  const media = await prisma.productMedia.create({ data: { organizationId: org, productId: "gamma:out", kind: "file", mime, name, size: buf.length, chunks: 0, ready: false } });
  const CH = 2 * 1024 * 1024; let idx = 0;
  for (let o = 0; o < buf.length; o += CH) await prisma.mediaChunk.create({ data: { organizationId: org, mediaId: media.id, idx: idx++, data: buf.subarray(o, o + CH).toString("base64") } });
  await prisma.productMedia.update({ where: { id: media.id }, data: { chunks: idx, ready: true } });
  return media.id;
}

// E-book escrito pelo time → texto com quebras de página para o Gamma (uma página por bloco)
export function ebookToGammaText(eb: Ebook) {
  const parts: string[] = [];
  parts.push(`# ${eb.titulo}\n\n${eb.subtitulo}${eb.autor ? `\n\n${eb.autor}` : ""}`);
  parts.push(`## Introdução\n\n${eb.introducao}`);
  eb.capitulos.forEach((c, i) => {
    let t = `## Capítulo ${i + 1}: ${c.titulo}\n\n${c.resumo ? `*${c.resumo}*\n\n` : ""}${(c.texto ?? []).join("\n\n")}`;
    if (c.passos?.length) t += `\n\n### Passo a passo\n\n${c.passos.map((p, k) => `${k + 1}. ${p}`).join("\n")}`;
    if (c.exemplo) t += `\n\n### Exemplo\n\n${c.exemplo}`;
    if (c.dica) t += `\n\n> 💡 Dica: ${c.dica}`;
    parts.push(t);
  });
  if (eb.checklist?.length) parts.push(`## Checklist\n\n${eb.checklist.map((x) => `- [ ] ${x}`).join("\n")}`);
  if (eb.bonus?.itens?.length) parts.push(`## Bônus: ${eb.bonus.titulo}\n\n${eb.bonus.itens.map((x) => `- ${x}`).join("\n")}`);
  parts.push(`## Conclusão\n\n${eb.conclusao}${eb.aviso ? `\n\n*${eb.aviso}*` : ""}`);
  return parts.join("\n\n---\n\n");
}
