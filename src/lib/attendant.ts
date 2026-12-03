// Atendente de IA para clínicas: responde pacientes no WhatsApp/Instagram,
// coleta dados, agenda no Google Calendar e move os cards do CRM automaticamente.
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig } from "./settings";
import { generateJSON, transcribeAudio, type Provider } from "./ai";
import { ensureStages, stageFor, moveToStage, addMessage, ensureTags, mergeTags, alert } from "./crm";
import { findFreeSlots, createEvent } from "./calendar";
import { sendText, sendAudio } from "./whatsapp";
import { sendDirect } from "./meta";
import { generateSpeech } from "./elevenlabs";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type Channel = "whatsapp" | "instagram";

export type Inbound = {
  channel: Channel;
  externalId: string; // JID do WhatsApp ou ID do Instagram
  replyTo: string; // número/ID para responder
  phone?: string;
  name?: string;
  text?: string;
  audioBase64?: string;
  audioMime?: string;
  messageId?: string;
};

async function orgModules(): Promise<string[]> {
  const org = await prisma.organization.findUnique({ where: { id: currentOrgId() }, select: { modules: true, isMaster: true } });
  if (org?.isMaster) return ["whatsapp", "instagram", "agenda", "crm", "voz", "secretario"];
  return Array.isArray(org?.modules) ? (org!.modules as string[]) : [];
}

const fmt = (d: Date, tz: string) =>
  d.toLocaleString("pt-BR", { timeZone: tz, weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export const DEFAULT_PROMPT = `Você é a recepcionista virtual da clínica. Atenda com simpatia e objetividade.
- Horário de atendimento: segunda a sexta, 8h às 18h.
- Especialidades/procedimentos: (liste aqui)
- Valores: (liste aqui ou diga que são informados na avaliação)
- Convênios aceitos: (liste aqui)
- Endereço: (endereço da clínica)
Objetivo: entender a necessidade do paciente, coletar nome completo e procedimento desejado e agendar uma avaliação.`;

type Decision = {
  reply: string;
  patient_name?: string;
  procedure?: string;
  action?: "none" | "schedule" | "handoff";
  appointment_start?: string;
  tags?: string[];
};

export async function handleInbound(msg: Inbound) {
  const organizationId = currentOrgId();
  const modules = await orgModules();
  if (!modules.includes(msg.channel)) return { skipped: "módulo do canal desativado" };

  // evita processar a mesma mensagem duas vezes (webhooks repetidos)
  if (msg.messageId) {
    const dup = await prisma.chatMessage.findFirst({ where: { organizationId, externalId: msg.messageId } });
    if (dup) return { skipped: "duplicada" };
  }

  let text = (msg.text ?? "").trim();
  let isAudio = false;
  if (!text && msg.audioBase64) {
    isAudio = true;
    text = await transcribeAudio(msg.audioBase64, msg.audioMime).catch(() => "");
    if (!text) text = "[áudio recebido – não foi possível transcrever]";
  }
  if (!text) return { skipped: "sem conteúdo" };

  await ensureStages();
  let contact = await prisma.contact.findFirst({ where: { organizationId, channel: msg.channel, externalId: msg.externalId } });
  if (!contact) {
    const st = await stageFor("new");
    contact = await prisma.contact.create({
      data: { organizationId, channel: msg.channel, externalId: msg.externalId, name: msg.name ?? "", phone: msg.phone ?? "", stageId: st.id },
    });
    await alert(`Novo lead no ${msg.channel === "whatsapp" ? "WhatsApp" : "Instagram"}: ${contact.name || contact.phone || "contato"}`);
  } else if (!contact.name && msg.name) {
    contact = await prisma.contact.update({ where: { id: contact.id }, data: { name: msg.name } });
  }
  await addMessage(contact.id, { direction: "in", author: "patient", text, type: isAudio ? "audio" : "text", externalId: msg.messageId });

  const cfg = await getConfig();
  if (contact.aiPaused) return { skipped: "atendimento humano" };
  if (cfg.AGENT_ENABLED === "off") return { skipped: "IA desativada" };

  const newStage = await stageFor("new");
  if (!contact.stageId || contact.stageId === newStage.id) await moveToStage(contact.id, "ai");

  const tz = cfg.TIMEZONE || "America/Sao_Paulo";
  const slotMin = Number(cfg.AGENT_SLOT_MINUTES) || 60;
  const canSchedule = modules.includes("agenda") && Boolean(cfg.GOOGLE_REFRESH_TOKEN);
  let slots: { start: string; end: string }[] = [];
  if (canSchedule) {
    slots = await findFreeSlots({
      durationMin: slotMin,
      from: new Date(),
      to: new Date(Date.now() + 10 * 86400_000),
      workStart: Number(cfg.AGENT_WORK_START) || 8,
      workEnd: Number(cfg.AGENT_WORK_END) || 18,
      max: 40,
    }).catch(() => []);
  }

  const history = await prisma.chatMessage.findMany({ where: { organizationId, contactId: contact.id }, orderBy: { createdAt: "desc" }, take: 20 });
  const transcript = history
    .reverse()
    .map((m) => `${m.author === "patient" ? "Paciente" : m.author === "ai" ? "Você" : "Atendente humano"}: ${m.text}`)
    .join("\n");

  const system = `${cfg.AGENT_PROMPT || DEFAULT_PROMPT}

Você se chama ${cfg.AGENT_NAME || "Assistente"} e conversa pelo ${msg.channel === "whatsapp" ? "WhatsApp" : "Instagram Direct"}.
Agora: ${fmt(new Date(), tz)} (fuso ${tz}).
Responda SEMPRE em JSON válido, em português do Brasil, mensagens curtas e naturais (máx. 3 frases), sem markdown.`;

  const prompt = `Dados já conhecidos do paciente: nome="${contact.name}", telefone="${contact.phone}", procedimento="${contact.procedure}", agendamento=${contact.appointmentAt ? fmt(contact.appointmentAt, tz) : "nenhum"}.
${canSchedule ? `Horários LIVRES para agendar (use somente estes, valor ISO entre colchetes):\n${slots.map((s) => `- ${fmt(new Date(s.start), tz)} [${s.start}]`).join("\n") || "(nenhum horário livre nos próximos dias)"}` : "Agendamento automático indisponível: colete os dados e diga que a equipe confirmará o horário."}

Conversa até agora:
${transcript}

Retorne JSON:
{"reply":"sua resposta ao paciente","patient_name":"nome se souber","procedure":"procedimento/especialidade se souber","action":"none|schedule|handoff","appointment_start":"ISO de um horário livre (apenas se action=schedule)","tags":["etiquetas curtas, ex.: Implante, Particular, Urgente"]}
Regras: use action="schedule" só quando o paciente CONFIRMAR um dos horários livres e você souber o nome. Use action="handoff" se o paciente pedir um humano, reclamar, falar de emergência ou de algo fora do seu conhecimento.`;

  let d: Decision;
  try {
    d = await generateJSON<Decision>({ system, prompt, provider: (cfg.AGENT_MODEL as Provider) || undefined, temperature: 0.4 });
  } catch (e) {
    await alert(`IA não conseguiu responder ${contact.name || contact.phone}: ${e instanceof Error ? e.message : e}`);
    return { error: "IA indisponível" };
  }

  const updates: Record<string, unknown> = {};
  if (d.patient_name && !contact.name) updates.name = d.patient_name.slice(0, 80);
  if (d.procedure) updates.procedure = d.procedure.slice(0, 80);
  if (d.tags?.length) updates.tags = mergeTags(contact.tags, await ensureTags(d.tags));
  if (Object.keys(updates).length) contact = await prisma.contact.update({ where: { id: contact.id }, data: updates });

  let reply = (d.reply || "").trim();
  let scheduled = false;

  if (d.action === "schedule" && canSchedule && d.appointment_start) {
    const wanted = Date.parse(d.appointment_start);
    const slot = slots.find((s) => Math.abs(Date.parse(s.start) - wanted) < 60_000);
    if (!slot) {
      reply = "Esse horário acabou de ser ocupado 😕 Posso te oferecer outro? " + (slots[0] ? `Tenho ${fmt(new Date(slots[0].start), tz)}.` : "");
    } else {
      try {
        const ev = await createEvent({
          title: `${contact.procedure || "Consulta"} – ${contact.name || contact.phone}`,
          start: slot.start,
          end: slot.end,
          description: `Paciente: ${contact.name}\nTelefone: ${contact.phone}\nCanal: ${msg.channel}\nProcedimento: ${contact.procedure}\nAgendado automaticamente pela IA.`,
        });
        contact = await prisma.contact.update({ where: { id: contact.id }, data: { appointmentAt: new Date(slot.start), appointmentEventId: ev.id } });
        await moveToStage(contact.id, "scheduled");
        await alert(`Novo agendamento confirmado: ${contact.name || contact.phone} – ${fmt(new Date(slot.start), tz)}`);
        scheduled = true;
      } catch (e) {
        reply = "Tive um problema para confirmar na agenda agora. Vou pedir para a equipe confirmar seu horário em instantes, tudo bem?";
        await prisma.contact.update({ where: { id: contact.id }, data: { aiPaused: true } });
        await moveToStage(contact.id, "human");
        await alert(`Falha ao agendar ${contact.name}: ${e instanceof Error ? e.message : e}`);
      }
    }
  } else if (d.action === "handoff") {
    await prisma.contact.update({ where: { id: contact.id }, data: { aiPaused: true } });
    await moveToStage(contact.id, "human");
    await alert(`${contact.name || contact.phone} pediu atendimento humano`);
  }

  if (!reply) return { ok: true };
  await deliver(msg.channel, msg.replyTo, contact.id, reply, { audio: cfg.AGENT_AUDIO_REPLY === "on" && modules.includes("voz"), alsoText: scheduled });
  return { ok: true, scheduled };
}

// Envia a resposta pelo canal certo e registra na conversa.
// A mensagem é gravada ANTES do envio para que o "eco" do WhatsApp não seja confundido com um atendente humano.
export async function deliver(channel: Channel, to: string, contactId: string, text: string, opts: { audio?: boolean; alsoText?: boolean; author?: "ai" | "human" } = {}) {
  const author = opts.author ?? "ai";
  const send = async (type: "text" | "audio", fn: () => Promise<string | undefined>) => {
    const rec = await addMessage(contactId, { direction: "out", author, text, type });
    try {
      const id = await fn();
      if (id) await prisma.chatMessage.update({ where: { id: rec.id }, data: { externalId: id } });
    } catch (e) {
      await prisma.chatMessage.delete({ where: { id: rec.id } }).catch(() => {});
      throw e;
    }
  };
  if (channel === "whatsapp" && opts.audio) {
    let mp3: Buffer | null = null;
    try {
      mp3 = await generateSpeech(text, currentOrgId());
    } catch {
      mp3 = null; // sem ElevenLabs: cai para texto
    }
    if (mp3) {
      await send("audio", () => sendAudio(to, mp3!.toString("base64")));
      if (!opts.alsoText) return;
    }
  }
  await send("text", async () => (channel === "whatsapp" ? sendText(to, text) : (await sendDirect(to, text))?.message_id));
}
