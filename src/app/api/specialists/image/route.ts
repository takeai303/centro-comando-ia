import { api, body } from "@/lib/api";
import { specialistImage } from "@/lib/specialists";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Social Media: gera a imagem do criativo
export const POST = api(async (req) => {
  const b = await body<{ brief?: string }>(req);
  const brief = String(b.brief || "").trim().slice(0, 1500);
  if (!brief) throw new Error("Descreva o criativo que você quer.");
  return { image: await specialistImage(brief) };
}, { module: "especialistas" });
