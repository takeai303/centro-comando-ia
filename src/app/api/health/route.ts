import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const checks: Record<string, string> = { authSecret: process.env.AUTH_SECRET ? "ok" : "AUSENTE" };
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = "ok";
  } catch (e) {
    checks.database = e instanceof Error ? e.message : "erro";
  }
  return NextResponse.json(checks);
}
