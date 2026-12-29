import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { runCron } from "@/lib/followup";
import { runBroadcasts } from "@/lib/broadcast";
import { runBillingNotices } from "@/lib/billing";
import { runEmailCampaigns } from "@/lib/email-campaigns";
import { runFunnels } from "@/lib/funnel";

export const maxDuration = 60;

// Chamado pela função agendada da Netlify (netlify/functions/cron.mts)
export async function POST(req: Request) {
  const expected = crypto.createHash("sha256").update(`${process.env.AUTH_SECRET ?? ""}:cron`).digest("hex");
  const got = req.headers.get("x-cron-key") ?? "";
  if (!process.env.AUTH_SECRET || got.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected))) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  // job=broadcast: chamado a cada minuto (fila do disparo em massa)
  // (inclui a fila do e-mail marketing: envios agendados e em andamento)
  // job=webhooks: aponta os webhooks do WhatsApp para este servidor (chamado ao iniciar fora da Netlify)
  if (new URL(req.url).searchParams.get("job") === "webhooks") {
    const r = await (await import("@/lib/whatsapp")).repointAllWebhooks();
    console.log("[whatsapp] webhooks reapontados", r);
    return NextResponse.json(r);
  }
  // Missão do Time: cada etapa leva minutos, então roda em segundo plano a cada minuto (a trava evita repetir)
  // VSL nova: grava a narração e monta o vídeo uma vez (em segundo plano)
  if (new URL(req.url).searchParams.get("job") === "broadcast") void import("@/lib/vsl").then((m) => m.composeVsl()).catch((e) => console.error("[vsl]", e?.message));
  if (new URL(req.url).searchParams.get("job") === "broadcast") void import("@/lib/mission").then((m) => m.runMissions()).catch((e) => console.error("[missao]", e?.message));
  if (new URL(req.url).searchParams.get("job") === "broadcast") return NextResponse.json({ ...(await runBroadcasts()), email: await runEmailCampaigns().catch((e) => ({ error: (e as Error).message })), instagram: await (await import("@/lib/ig-publish")).runIgPosts().catch((e) => ({ error: (e as Error).message })) });
  return NextResponse.json({
    ...(await runCron()),
    broadcast: await runBroadcasts().catch((e) => ({ error: (e as Error).message })),
    email: await runEmailCampaigns().catch((e) => ({ error: (e as Error).message })),
    // Assinaturas do painel: aviso de renovação, bloqueio ao vencer e cobrança diária até pagar
    billing: await runBillingNotices().catch((e) => ({ error: (e as Error).message })),
    // Funil de vendas: oferta seguinte dos produtos e ofertas de upgrade de plano
    funnel: await runFunnels().catch((e) => ({ error: (e as Error).message })),
    // Comissões: Pix automático para vendedores que ativaram (1 saque a cada 30 dias)
    siteVideos: await (await import("@/lib/site-video")).runSiteVideos().catch((e) => ({ error: (e as Error).message })),
    missions: await (await import("@/lib/mission")).runMissions().catch((e) => ({ error: (e as Error).message })),
    socialVideos: await (await import("@/lib/social-pack")).runSocialVideos().catch((e) => ({ error: (e as Error).message })),
    instagram: await (await import("@/lib/ig-publish")).runIgPosts().catch((e) => ({ error: (e as Error).message })),
    payouts: await (await import("@/lib/payouts")).runAutoPayouts().catch((e) => ({ error: (e as Error).message })),
  });
}
