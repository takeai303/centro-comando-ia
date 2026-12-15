// Respostas dos e-mails de campanha (Brevo Inbound Parsing)
import crypto from "node:crypto";
import { prisma, logActivity } from "./db";
import { withOrg } from "./context";
import { appUrl, getConfig, requireKeys } from "./settings";
import { ensureStages, ensureTags } from "./crm";

export const inboundKey = (orgId: string) => crypto.createHmac("sha256", process.env.AUTH_SECRET || "scala").update(`brevo-inbound:${orgId}`).digest("hex").slice(0, 32);
export const inboundUrl = (orgId: string) => `${appUrl().replace(/\/$/, "")}/api/webhooks/brevo-inbound?org=${orgId}&k=${inboundKey(orgId)}`;

type InItem = { Recipients?: string[]; To?: { Address?: string }[]; From?: { Name?: string; Address?: string }; Subject?: string; ExtractedMarkdownMessage?: string; RawTextBody?: string };

// Brevo manda { items: [...] }: acha o destinatário pelo endereço r-<id>@…, tira da sequência e leva a resposta para o CRM
export async function handleInbound(orgId: string, payload: { items?: InItem[] }) {
  let done = 0;
  for (const it of payload.items ?? []) {
    const addrs = [...(it.Recipients ?? []), ...(it.To ?? []).map((t) => t.Address ?? "")].map((a) => String(a).toLowerCase());
    const rid = addrs.map((a) => a.match(/(?:^|<)r-([a-z0-9]+)@/)?.[1]).find(Boolean);
    const text = String(it.ExtractedMarkdownMessage || it.RawTextBody || "").trim().slice(0, 4000);
    const from = String(it.From?.Address ?? "").toLowerCase();
    await withOrg(orgId, async () => {
      const r = rid ? await prisma.emailRecipient.findFirst({ where: { id: rid, organizationId: orgId }, include: { campaign: { select: { name: true } } } }) : null;
      const email = r?.email || from;
      if (!email) return;
      if (r) await prisma.emailRecipient.update({ where: { id: r.id }, data: { repliedAt: new Date(), replyText: text, nextAt: null } });
      // Mesmo e-mail em outras sequências ativas também para
      await prisma.emailRecipient.updateMany({ where: { organizationId: orgId, email, repliedAt: null, nextAt: { not: null } }, data: { repliedAt: new Date(), nextAt: null } });
      // CRM: cria/atualiza o lead com a resposta
      const stages = await ensureStages();
      const tags = await ensureTags(["Respondeu e-mail"]);
      const name = r?.name || it.From?.Name || email;
      const note = `📧 Respondeu o e-mail${r ? ` da campanha "${r.campaign.name}"` : ""} em ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}:\n${text}`;
      const ex = await prisma.contact.findFirst({ where: { organizationId: orgId, OR: [{ email }, { channel: "email", externalId: email }] } });
      if (ex) {
        const cur = Array.isArray(ex.tags) ? (ex.tags as string[]) : [];
        await prisma.contact.update({ where: { id: ex.id }, data: { notes: `${note}\n\n${ex.notes ?? ""}`.slice(0, 8000), tags: [...new Set([...cur, ...tags])], lastMessageAt: new Date(), lastMessagePreview: text.slice(0, 140), unread: { increment: 1 } } });
      } else {
        await prisma.contact.create({ data: { organizationId: orgId, channel: "email", externalId: email, name, email, phone: "", stageId: stages[0]?.id, tags, notes: note, origin: "E-mail", lastMessageAt: new Date(), lastMessagePreview: text.slice(0, 140), unread: 1 } as never });
      }
      await logActivity("alerta:lead", `📧 ${name} respondeu o e-mail${r ? ` "${r.campaign.name}"` : ""}: "${text.slice(0, 120)}" → saiu da sequência e está no CRM`);
      done++;
    });
  }
  return { ok: true, respostas: done };
}

// Liga a leitura de respostas na Brevo (webhook do tipo inbound para o domínio de respostas)
export async function setupInbound(orgId: string) {
  const cfg = await getConfig();
  requireKeys(cfg, ["BREVO_API_KEY"], "Brevo");
  const domain = String(cfg.EMAIL_REPLY_DOMAIN ?? "").trim().toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) throw new Error("Preencha o Domínio de respostas (ex.: reply.seudominio.com.br) e salve antes.");
  const res = await fetch("https://api.brevo.com/v3/webhooks", {
    method: "POST",
    headers: { "api-key": cfg.BREVO_API_KEY, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ type: "inbound", events: ["inboundEmailProcessed"], url: inboundUrl(orgId), domain, description: "Painel Scala AI – respostas dos e-mails" }),
  });
  const d: any = await res.json().catch(() => ({}));
  if (!res.ok && !/already exist/i.test(String(d?.message ?? ""))) throw new Error(`Brevo: ${d?.message ?? res.statusText}. Confira se o domínio ${domain} está com os 2 registros MX e se o domínio principal está autenticado na Brevo.`);
  await logActivity("marketing", `Leitura de respostas dos e-mails ligada (${domain})`);
  return { ok: true, domain };
}
