// Funções que dependem da aprovação do app pela Meta (Análise do App): postar no Instagram e criar campanhas.
// Até a aprovação, para os clientes elas aparecem como "Beta · em liberação pela Meta"; a Matriz usa normalmente.
import { getMasterConfig } from "./settings";
import { prisma } from "./db";
import { currentOrgId, withSystem } from "./context";

export const BETA_LABEL = "Beta · em liberação pela Meta";
export const BETA_TEXT = "Esta função está em fase de liberação pela Meta (Facebook/Instagram). Assim que a Meta concluir a aprovação, ela é liberada automaticamente na sua conta, sem você precisar fazer nada e sem custo adicional. Enquanto isso, você pode baixar o conteúdo e postar pelo app, ou criar a campanha no Gerenciador de Anúncios.";
export const BETA_AI_NOTE = "FUNÇÕES EM LIBERAÇÃO (BETA): a postagem automática no Instagram (Reels e criativos) e a criação de campanhas na Meta direto pelo painel estão em fase final de liberação pela Meta (Facebook/Instagram). Quando o cliente perguntar ou quando for falar dessas funções, diga com naturalidade que estão em liberação pela Meta e são liberadas automaticamente na conta dele assim que a Meta aprovar, sem custo adicional e sem ele precisar fazer nada. Nunca prometa data. Todo o resto do painel já está 100% disponível (atendimento com IA, CRM, disparos, prospecção, sites, funis, especialistas, escritório virtual, vitrine, métricas do tráfego, comando pelo Claude).";

export async function metaApproved() {
  const m = await getMasterConfig().catch(() => ({} as Record<string, string>));
  return ["1", "true", "on", "sim"].includes(String((m as Record<string, string>).META_APP_APPROVED || "").toLowerCase());
}

// true = esta organização ainda vê as funções como beta (clientes, enquanto a Meta não aprovou)
export async function metaBetaFor(orgId = currentOrgId()) {
  if (await metaApproved()) return false;
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId }, select: { isMaster: true } }));
  return !org?.isMaster;
}

export async function assertNotBeta() {
  if (await metaBetaFor()) throw new Error(`${BETA_LABEL}: ${BETA_TEXT}`);
}
