import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { runCron } from "@/lib/followup";
import { runBroadcasts } from "@/lib/broadcast";
import { runBillingNotices } from "@/lib/billing";

export const maxDuration = 60;

// Chamado pela função agendada da Netlify (netlify/functions/cron.mts)
export async function POST(req: Request) {
  const expected = crypto.createHash("sha256").update(`${process.env.AUTH_SECRET ?? ""}:cron`).digest("hex");
  const got = req.headers.get("x-cron-key") ?? "";
  if (!process.env.AUTH_SECRET || got.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected))) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  // job=broadcast: chamado a cada minuto (fila do disparo em massa)
  if (new URL(req.url).searchParams.get("job") === "broadcast") return NextResponse.json(await runBroadcasts());
  return NextResponse.json({
    ...(await runCron()),
    broadcast: await runBroadcasts().catch((e) => ({ error: (e as Error).message })),
    // Assinaturas do painel: aviso de renovação, bloqueio ao vencer e cobrança diária até pagar
    billing: await runBillingNotices().catch((e) => ({ error: (e as Error).message })),
  });
}
