import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { runCron } from "@/lib/followup";

export const maxDuration = 60;

// Chamado pela função agendada da Netlify (netlify/functions/cron.mts)
export async function POST(req: Request) {
  const expected = crypto.createHash("sha256").update(`${process.env.AUTH_SECRET ?? ""}:cron`).digest("hex");
  const got = req.headers.get("x-cron-key") ?? "";
  if (!process.env.AUTH_SECRET || got.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected))) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  return NextResponse.json(await runCron());
}
