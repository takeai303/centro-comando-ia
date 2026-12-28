import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const checks: Record<string, string> = {
    authSecret: process.env.AUTH_SECRET ? "ok" : "AUSENTE",
    metaAppId: process.env.META_APP_ID ? "ok" : "AUSENTE",
    metaAppSecret: process.env.META_APP_SECRET ? "ok" : "AUSENTE",
    versao: (process.env.RAILWAY_GIT_COMMIT_SHA || "").slice(0, 7) || "?",
  };
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = "ok";
  } catch (e) {
    checks.database = e instanceof Error ? e.message : "erro";
  }
  checks.ffmpeg = (await import("@/lib/reel-compose").then((m) => m.hasFfmpeg()).catch(() => false)) ? "ok" : "AUSENTE";
  return NextResponse.json(checks);
}
