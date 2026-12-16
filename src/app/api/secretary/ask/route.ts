import { api, body } from "@/lib/api";
import { askSecretary } from "@/lib/secretary";
import { screenFromText } from "@/lib/screen-intent";

export const maxDuration = 180;

// Se a conexão do celular cair no meio, o app repete o MESMO pedido (mesmo rid): aqui ele não é executado de novo,
// só devolve o resultado (ou espera terminar). Evita site/disparo duplicado.
const g = globalThis as unknown as { __alfredRuns?: Map<string, { at: number; p: Promise<unknown> }> };
const runs = (g.__alfredRuns ??= new Map());

export const POST = api(async (req, _ctx, app) => {
  const { question, history, userName, tratamento, rid } = await body<{ question: string; history?: { role: "user" | "assistant"; text: string }[]; userName?: string; tratamento?: string; rid?: string }>(req);
  if (!question?.trim()) throw new Error("Faça uma pergunta.");
  const now = Date.now();
  for (const [k, v] of runs) if (now - v.at > 10 * 60_000) runs.delete(k);
  const key = rid ? `${app.orgId}:${app.userId}:${rid}` : "";
  if (key && runs.has(key)) return runs.get(key)!.p;
  // Pediu para abrir uma tela: abre a certa mesmo se a IA só responder (a tela que a IA abriu, se abriu, vale)
  const want = screenFromText(question);
  const p = askSecretary(app, question.trim(), history ?? [], { userName, tratamento }).then((r) => (want && !r.nav ? { ...r, nav: want } : r));
  if (key) { runs.set(key, { at: now, p }); p.catch(() => runs.delete(key)); }
  return p;
}, { module: "secretario" });
