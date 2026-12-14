import { api } from "@/lib/api";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// O que o Claude pediu a cada especialista (aparece na aba "Feito pelo Claude")
export const GET = api(async (req) => {
  const id = new URL(req.url).searchParams.get("id") || undefined;
  return prisma.specialistJob.findMany({ where: id ? { specialist: id } : {}, orderBy: { createdAt: "desc" }, take: 30 });
}, { module: "especialistas" });
