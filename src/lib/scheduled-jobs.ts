// Tarefas agendadas do painel (rodam pelo cron): prospecção por CNAE com disparo programado e mensagem única agendada.
// Ficam em Setting SCHEDULED_JOBS (lista JSON) de cada empresa.
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";
import { getConfig, saveSettings, type Config } from "./settings";

type CnaeJob = { id: string; type: "cnae_campaign"; cnae: string; uf: string; municipio?: string; limit: number; message: string; name: string; at: string; status: string; result?: string };
type MsgJob = { id: string; type: "message"; phone: string; text: string; at: string; status: string; result?: string };
type Job = CnaeJob | MsgJob;

function jobs(cfg: Config): Job[] { try { const j = JSON.parse(cfg.SCHEDULED_JOBS || "[]"); return Array.isArray(j) ? j : []; } catch { return []; } }
async function update(id: string, patch: Partial<Job>) {
  const list = jobs(await getConfig()).map((j) => (j.id === id ? ({ ...j, ...patch } as Job) : j));
  await saveSettings({ SCHEDULED_JOBS: JSON.stringify(list.slice(-30)) });
}

// Busca as empresas do CNAE, fica só com WhatsApp válido, importa na lista de prospecção e agenda a campanha
async function runCnae(j: CnaeJob) {
  const { searchByCnae, importLeads, normalizePhone } = await import("./prospect");
  const { checkWhatsappNumbers } = await import("./whatsapp");
  const { createCampaign } = await import("./broadcast");
  const already = new Set((await prisma.prospectLead.findMany({ where: { organizationId: currentOrgId() }, select: { phone: true } })).map((x) => x.phone));
  const valid: { name: string; company: string; phone: string; cnpj: string; city: string; uf: string; email: string }[] = [];
  let cursor: string | undefined, checked = 0;
  for (let round = 0; round < 4 && valid.length < j.limit; round++) {
    const r = await searchByCnae({ cnae: j.cnae, uf: j.uf, municipio: j.municipio, cursor, onlyActive: true, limit: 300 });
    const cands = r.companies.flatMap((c) => [c.telefone, c.telefone2].filter(Boolean).map((t) => ({ c, phone: normalizePhone(t) ?? "" }))).filter((x) => x.phone && !already.has(x.phone));
    const uniq = [...new Map(cands.map((x) => [x.phone, x])).values()].slice(0, 200);
    if (uniq.length) {
      const res = await checkWhatsappNumbers(uniq.map((x) => x.phone));
      checked += res.length;
      for (const x of uniq) {
        if (valid.length >= j.limit) break;
        if (!res.find((y) => y.number === x.phone)?.exists || valid.some((v) => v.cnpj === x.c.cnpj)) continue;
        valid.push({ name: x.c.dono || "", company: x.c.nomeFantasia || x.c.razaoSocial, phone: x.phone, cnpj: x.c.cnpj, city: x.c.cidade, uf: x.c.uf, email: x.c.email });
        already.add(x.phone);
      }
    }
    if (!r.cursor) break;
    cursor = r.cursor;
  }
  if (!valid.length) throw new Error(`nenhuma empresa com WhatsApp válido encontrada (${checked} números conferidos)`);
  const imp = await importLeads(valid.map((v) => ({ ...v, extra: { cnae: j.cnae } })), "cnae");
  const c = await createCampaign({ name: j.name, message: j.message, useAi: true, minDelay: 60, maxDelay: 150, recipients: valid.map((v) => ({ name: v.name, company: v.company, phone: v.phone })) });
  await prisma.broadcastCampaign.update({ where: { id: c.id }, data: { status: "scheduled", nextSendAt: new Date(j.at) } });
  return `${valid.length} clínicas com WhatsApp válido (${checked} números conferidos, ${imp.created} novas na lista). Campanha "${j.name}" agendada.`;
}

// Mensagem única agendada para um contato do CRM (entra na conversa e no Follow-up)
async function runMsg(j: MsgJob) {
  const d = j.phone.replace(/\D/g, "");
  let c = await prisma.contact.findFirst({ where: { organizationId: currentOrgId(), channel: "whatsapp", phone: { endsWith: d.slice(-10) } } });
  // Contato apagado do CRM: recria (com a etiqueta Prospecção) para a conversa e o SDR continuarem
  if (!c) {
    const phone = d.length <= 11 ? `55${d}` : d;
    const { ensureTags, stageFor } = await import("./crm");
    const st = await stageFor("ai");
    c = await prisma.contact.create({ data: { organizationId: currentOrgId(), name: (j as MsgJob & { name?: string }).name ?? "", phone, channel: "whatsapp", externalId: `${phone}@s.whatsapp.net`, tags: (await ensureTags(["Prospecção"])) as never, stageId: st?.id, origin: "Prospecção" } });
  }
  const { deliver } = await import("./attendant");
  const { moveToStage } = await import("./crm");
  await deliver("whatsapp", c.phone || c.externalId, c.id, j.text, { kind: "followup" });
  await prisma.contact.update({ where: { id: c.id }, data: { followupCount: { increment: 1 } } });
  await moveToStage(c.id, "followup").catch(() => {});
  return `enviada para ${c.name || c.phone}`;
}

export async function runScheduledJobs(cfg: Config) {
  const list = jobs(cfg).filter((j) => j.status === "pending");
  for (const j of list) {
    // A prospecção é preparada antes (busca + validação levam alguns minutos); a mensagem só sai na hora marcada
    if (j.type === "message" && new Date(j.at) > new Date()) continue;
    if (j.type === "cnae_campaign" && new Date(j.at).getTime() - Date.now() > 3 * 3600_000) continue;
    await update(j.id, { status: "running" });
    try {
      const r = j.type === "cnae_campaign" ? await runCnae(j) : await runMsg(j);
      await update(j.id, { status: "done", result: r });
      await logActivity(j.type === "message" ? "followup" : "prospeccao", `✅ Tarefa agendada: ${r}`);
    } catch (e) {
      await update(j.id, { status: "error", result: (e as Error).message });
      await logActivity(j.type === "message" ? "followup" : "prospeccao", `Tarefa agendada falhou: ${(e as Error).message}`, "error");
    }
  }
}
