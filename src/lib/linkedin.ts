// LinkedIn assistido: o LinkedIn não permite automação de convites/mensagens, então o painel prepara
// a mensagem de cada etapa e controla os dias; o usuário clica em Copiar + Abrir perfil e envia.
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig, saveSettings } from "./settings";

export type LiStep = { title: string; delayDays: number; text: string };
export const LI_DEFAULT: LiStep[] = [
  { title: "Convite de conexão", delayDays: 0, text: "" },
  { title: "1ª mensagem (uma semana depois de conectar)", delayDays: 7, text: "Opa {nome}, beleza?\n\nAcho que nos conectamos aqui no LinkedIn há mais ou menos 1 semana, não sei se você lembra. Dei uma boa olhada no perfil da {empresa} antes de vir te mandar mensagem.\n\nEu trabalho na Scala AI, uma empresa focada em fazer a área comercial vender mais: atendentes com inteligência artificial humanizada que atendem e vendem 24 horas por dia, mais um sistema completo de vendas.\n\nNosso principal objetivo é ajudar a equipe comercial a prospectar e atender de forma mais eficiente e, consequentemente, vender mais todos os meses.\n\nMe fala uma coisa: é com você que eu trato sobre esse assunto?\n\nUm abraço!" },
  { title: "2ª mensagem (follow-up)", delayDays: 3, text: "Fala {nome}!\n\nVocê chegou a ver minha última mensagem? Me dá uma resposta aqui, se possível.\n\nAbraço!" },
  { title: "3ª mensagem (última)", delayDays: 4, text: "Fala {nome}, tudo certo?\n\nAcho que você não viu minhas últimas mensagens e, por não ter nenhuma resposta, imagino que eu possa estar te incomodando. Quando estiver tranquilo e puder me direcionar para o responsável pela área comercial da {empresa}, me chama aqui, beleza?\n\nUm abraço!" },
];
const DAY = 86400_000;

export async function liSteps(): Promise<LiStep[]> {
  const raw = (await getConfig()).LINKEDIN_TEMPLATES;
  try { const s = JSON.parse(raw || "[]"); if (Array.isArray(s) && s.length >= 2) return s as LiStep[]; } catch { /* usa o padrão */ }
  return LI_DEFAULT;
}
export async function saveLiSteps(steps: LiStep[]) {
  const clean = steps.slice(0, 8).map((s, i) => ({ title: String(s.title ?? "").slice(0, 80) || `Etapa ${i + 1}`, delayDays: Math.max(0, Math.min(60, Math.round(Number(s.delayDays) || 0))), text: String(s.text ?? "").slice(0, 2500) }));
  if (clean.length < 2) throw new Error("A cadência precisa de pelo menos o convite e 1 mensagem.");
  await saveSettings({ LINKEDIN_TEMPLATES: JSON.stringify(clean) });
  return clean;
}
export const fillLi = (t: string, name: string, company: string) =>
  t.replace(/\{nome\}/gi, (name || "").trim().split(/\s+/)[0] || "").replace(/\{empresa\}/gi, company.trim() || "sua empresa").replace(/(Opa|Fala|Olá|Oi)\s+([,!])/g, "$1$2");

// "Nome | Empresa | https://linkedin.com/in/…" (uma pessoa por linha)
export async function addLiLeads(text: string) {
  const organizationId = currentOrgId();
  const rows = String(text ?? "").split(/\n+/).map((l) => l.trim()).filter(Boolean).slice(0, 500);
  let added = 0, sent = 0, fail = "";
  const cfg = await getConfig();
  const auto = cfg.SNOVIO_AUTO === "on" && Boolean(cfg.SNOVIO_CLIENT_ID && cfg.SNOVIO_CLIENT_SECRET && cfg.SNOVIO_LIST_ID);
  for (const l of rows) {
    const url = (l.match(/https?:\/\/[^\s|,;]*linkedin\.com\/[^\s|,;]+/i)?.[0] ?? "").replace(/[?#].*$/, "");
    const parts = l.replace(url, "").split(/[|;\t]|,(?=\s)/).map((x) => x.trim()).filter(Boolean);
    const name = parts[0] ?? "";
    if (!name && !url) continue;
    if (url && (await prisma.linkedinLead.findFirst({ where: { organizationId, profileUrl: url } }))) continue;
    const lead = await prisma.linkedinLead.create({ data: { organizationId, name, company: parts[1] ?? "", profileUrl: url, nextAt: new Date() } });
    added++;
    if (auto && url) { try { await pushToSnov(lead.id); sent++; } catch (e) { fail = (e as Error).message; } }
  }
  return { added, snovio: sent, erro: fail };
}

// Avança a cadência: enviei → agenda a próxima etapa; aceitou → libera a 1ª mensagem; respondeu/encerrar → sai da fila
export async function liAction(id: string, action: string) {
  const lead = await prisma.linkedinLead.findUniqueOrThrow({ where: { id } });
  const steps = await liSteps();
  const now = new Date();
  if (action === "sent") {
    if (lead.step === 0) return prisma.linkedinLead.update({ where: { id }, data: { status: "convite", lastAt: now, nextAt: null } });
    const nx = steps[lead.step + 1];
    return prisma.linkedinLead.update({ where: { id }, data: { step: lead.step + 1, status: nx ? "ativo" : "encerrado", lastAt: now, nextAt: nx ? new Date(now.getTime() + nx.delayDays * DAY) : null } });
  }
  if (action === "accepted") return prisma.linkedinLead.update({ where: { id }, data: { step: 1, status: "ativo", nextAt: new Date(now.getTime() + (steps[1]?.delayDays ?? 7) * DAY) } });
  if (action === "now") return prisma.linkedinLead.update({ where: { id }, data: { nextAt: now } });
  if (action === "replied") return prisma.linkedinLead.update({ where: { id }, data: { status: "respondeu", nextAt: null } });
  if (action === "stop") return prisma.linkedinLead.update({ where: { id }, data: { status: "encerrado", nextAt: null } });
  if (action === "delete") { await prisma.linkedinLead.delete({ where: { id } }); return { ok: true }; }
  throw new Error("Ação inválida.");
}

// Automático: manda a pessoa para a lista do Snov.io (a campanha de lá faz convite e mensagens) e tira da fila manual
export async function pushToSnov(id: string, listId?: string) {
  const { snovAddProspect } = await import("./snovio");
  const l = await prisma.linkedinLead.findUniqueOrThrow({ where: { id } });
  if (!l.profileUrl) throw new Error(`${l.name || "Pessoa"} sem link do perfil.`);
  await snovAddProspect({ name: l.name, company: l.company, linkedinUrl: l.profileUrl }, listId);
  return prisma.linkedinLead.update({ where: { id }, data: { status: "automatico", nextAt: null, lastAt: new Date(), notes: `Enviado ao Snov.io em ${new Date().toLocaleDateString("pt-BR")}` } });
}
