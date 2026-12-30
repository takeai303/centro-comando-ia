// Thiago (Estrategista Digital) supervisiona o trabalho de todos os especialistas: dá nota de 0 a 10
// e, abaixo de 7, manda refazer com o que melhorar (até 3 tentativas). Fica tudo salvo no painel de cada especialista.
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { generateJSON } from "./ai";

export type Review = { nota: number; motivo: string; tentativas: number; aprovado: boolean };
export const NOTA_MINIMA = 7;
const MAX_TENTATIVAS = 3;

async function grade(label: string, ask: string, output: string) {
  const r = await generateJSON<{ nota: number; motivo: string; refazer: string }>({
    system: `Você é Thiago, Estrategista Digital e líder do Time de Especialistas. Seu papel é revisar o trabalho de ${label} antes de chegar ao cliente.
Avalie com rigor de diretor de agência: 1) atende exatamente ao pedido; 2) qualidade profissional e específica para o negócio (nada genérico); 3) está pronto para usar, completo, sem campos em branco; 4) não inventa números, depoimentos ou promessas proibidas; 5) clareza e capacidade de gerar vendas/resultado.
Responda em JSON: {"nota": número inteiro de 0 a 10, "motivo": uma frase curta explicando a nota, "refazer": se nota < ${NOTA_MINIMA}, instruções objetivas do que corrigir; senão ""}. Português do Brasil.`,
    prompt: `PEDIDO (julgue a entrega SOMENTE em relação a este pedido e ao produto descrito nele):\n${ask.slice(0, 5000)}\n\nENTREGA DE ${label.toUpperCase()}:\n${output.slice(0, 14000)}`,
    temperature: 0.2, noBusiness: true,
  });
  const nota = Math.max(0, Math.min(10, Math.round(Number(r?.nota) || 0)));
  return { nota, motivo: String(r?.motivo ?? "").slice(0, 300), refazer: String(r?.refazer ?? "").slice(0, 1500) };
}

// produce(feedback) gera a entrega; na 1ª vez feedback = "". Devolve a melhor versão e a nota.
export async function supervise<T extends string>(o: { specialist: string; label: string; ask: string; produce: (feedback: string) => Promise<T>; snapshot?: (out: T) => string }): Promise<{ output: T; review: Review | null }> {
  let best: { output: T; nota: number; motivo: string } | null = null;
  let feedback = "";
  let tries = 0;
  for (; tries < MAX_TENTATIVAS; ) {
    const output = await o.produce(feedback);
    tries++;
    let g: Awaited<ReturnType<typeof grade>>;
    try { g = await grade(o.label, o.ask, o.snapshot ? o.snapshot(output) : output); }
    catch (e) { console.warn("[supervisor] revisão falhou:", (e as Error).message); if (!best) return { output, review: null }; break; }
    if (!best || g.nota >= best.nota) best = { output, nota: g.nota, motivo: g.motivo };
    if (g.nota >= NOTA_MINIMA) break;
    feedback = `O Estrategista Digital (Thiago) revisou sua entrega anterior e deu nota ${g.nota}/10. Motivo: ${g.motivo}\nO que corrigir: ${g.refazer}\nRefaça a entrega completa corrigindo tudo isso.`;
  }
  const review: Review = { nota: best!.nota, motivo: best!.motivo, tentativas: tries, aprovado: best!.nota >= NOTA_MINIMA };
  await prisma.specialistReview.create({ data: { organizationId: currentOrgId(), specialist: o.specialist, request: o.ask.slice(0, 500), nota: review.nota, motivo: review.motivo, tentativas: tries } }).catch((e) => console.warn("[supervisor] salvar:", e.message));
  return { output: best!.output, review };
}

export async function listReviews(specialist: string) {
  const rows = await prisma.specialistReview.findMany({ where: { specialist }, orderBy: { createdAt: "desc" }, take: 30 });
  const media = rows.length ? rows.reduce((a, r) => a + r.nota, 0) / rows.length : null;
  return { media, rows };
}
