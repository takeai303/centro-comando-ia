// Ficha do Negócio: o Thiago (Estrategista) faz 5 perguntas uma vez só e o time inteiro usa as respostas
// (Lucas na copy, Bia nos criativos, Pedro nas páginas, Rafael nas campanhas, Thiago no funil e nas notas).
import { prisma } from "./db";
import { currentOrgId } from "./context";

export const PROFILE_KEY = "FICHA_NEGOCIO";
export const QUESTIONS = [
  { key: "vende", label: "O que você vende e para quem?", hint: "Ex.: roupa feminina plus size para mulheres de 25 a 45 anos" },
  { key: "compram", label: "Como seus clientes compram?", hint: "Ex.: pelo WhatsApp e pela loja física; pagam no Pix ou cartão" },
  { key: "tem", label: "O que você já tem pronto?", hint: "Ex.: fotos dos produtos, Instagram com 3 mil seguidores, site, vídeos" },
  { key: "jeito", label: "Qual o seu jeito de falar com o cliente?", hint: "Ex.: leve e próximo, sem enrolar, pode usar gíria e emoji" },
  { key: "proibido", label: "O que NÃO pode ser dito?", hint: "Ex.: não prometer prazo de entrega, não falar preço no anúncio" },
] as const;
export type Profile = Partial<Record<(typeof QUESTIONS)[number]["key"], string>> & { at?: string };

export async function getProfile(orgId = currentOrgId()): Promise<Profile> {
  const row = await prisma.setting.findUnique({ where: { organizationId_key: { organizationId: orgId, key: PROFILE_KEY } } });
  try { return row?.value ? (JSON.parse(row.value) as Profile) : {}; } catch { return {}; }
}

export async function saveProfile(input: Record<string, unknown>) {
  const p: Profile = { at: new Date().toISOString() };
  for (const q of QUESTIONS) p[q.key] = String(input[q.key] ?? "").trim().slice(0, 800);
  if (!p.vende || p.vende.length < 5) throw new Error("Conte o que você vende e para quem.");
  const organizationId = currentOrgId();
  const value = JSON.stringify(p);
  await prisma.setting.upsert({ where: { organizationId_key: { organizationId, key: PROFILE_KEY } }, create: { organizationId, key: PROFILE_KEY, value, secret: false }, update: { value } });
  return p;
}

export const profileReady = (p: Profile) => Boolean(p.vende && p.vende.length >= 5);

// Texto que vai no começo do pedido de todo especialista
export function profileText(p: Profile) {
  if (!profileReady(p)) return "";
  const l = [
    "FICHA DO NEGÓCIO (respostas do cliente ao Thiago; siga sempre):",
    `- O que vende e para quem: ${p.vende}`,
    p.compram && `- Como os clientes compram: ${p.compram}`,
    p.tem && `- O que já tem pronto: ${p.tem}`,
    p.jeito && `- Jeito de falar (use este tom): ${p.jeito}`,
    p.proibido && `- NUNCA diga ou prometa: ${p.proibido}`,
  ];
  return l.filter(Boolean).join("\n");
}

export async function profileContext(orgId = currentOrgId()) {
  return profileText(await getProfile(orgId).catch(() => ({})));
}
