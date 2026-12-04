import { api, body } from "@/lib/api";
import { generateVariants } from "@/lib/broadcast";

export const maxDuration = 30;

export const POST = api(async (req) => {
  const { objetivo, tom } = await body<{ objetivo: string; tom?: string }>(req);
  if (!objetivo?.trim()) throw new Error("Descreva o objetivo/oferta do disparo.");
  return { variacoes: await generateVariants(objetivo.trim(), tom) };
}, { module: "prospeccao" });
