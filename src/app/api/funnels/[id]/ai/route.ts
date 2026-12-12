import { api, body } from "@/lib/api";
import { editPageWithAI } from "@/lib/funnels";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// "Peça para a IA": muda a página do jeito que o cliente escrever
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ pageId: string; instruction: string }>(req);
  if (!b.instruction?.trim()) throw new Error("Escreva o que você quer mudar.");
  return editPageWithAI(id, b.pageId, b.instruction);
}, { module: "funis" });
