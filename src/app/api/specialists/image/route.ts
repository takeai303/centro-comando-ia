import { api, body } from "@/lib/api";
import { specialistImage } from "@/lib/specialists";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Social Media: gera a imagem do criativo
export const POST = api(async (req) => {
  const b = await body<{ brief?: string }>(req);
  const brief = String(b.brief || "").trim().slice(0, 1500);
  if (!brief) throw new Error("Descreva o criativo que você quer.");
  const image = await specialistImage(brief);
  const m = /^data:([^;]+);base64,(.+)$/.exec(image);
  const st = m ? await prisma.storedImage.create({ data: { organizationId: currentOrgId(), data: m[2], mimeType: m[1], prompt: `especialista:socialmedia:${brief}`.slice(0, 900) } }) : null;
  return { image, imageId: st?.id ?? null };
}, { module: "especialistas" });
