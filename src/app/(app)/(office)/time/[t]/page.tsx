"use client";
// Colunas do Escritório: cada time com os seus especialistas e o piloto automático deles
import { use } from "react";
import { notFound } from "next/navigation";
import { SpecialistsTeam } from "@/components/SpecialistsTeam";

const TIMES: Record<string, { title: string; subtitle: string; ids: string[]; autopilot: string[] }> = {
  marketing: { title: "Time de Marketing", subtitle: "Bia (Social Media), Lucas (Copywriter), Rafael (Tráfego), Camila (Web Designer), Pedro (Desenvolvedor Web), Edu (Editor de Vídeo) e Thiago (Estrategista), que supervisiona e dá nota em tudo.", ids: ["socialmedia", "copywriter", "trafego", "webdesigner", "dev", "video", "estrategista"], autopilot: ["AUTOPILOT_SOCIAL", "AUTOPILOT_COPY", "AUTOPILOT_TRAFEGO", "AUTOPILOT_WEB", "AUTOPILOT_ESTRATEGISTA"] },
  financeiro: { title: "Contador", subtitle: "Marcos, consultor contábil: impostos, MEI e Simples, precificação e o resumo financeiro do dia.", ids: ["contabil"], autopilot: ["AUTOPILOT_CONTABIL"] },
  juridico: { title: "Jurídico", subtitle: "Dr. Henrique, consultor jurídico: contratos, LGPD, direito do consumidor e trabalhista.", ids: ["juridico"], autopilot: ["AUTOPILOT_JURIDICO"] },
};

export default function Page({ params }: { params: Promise<{ t: string }> }) {
  const { t } = use(params);
  const cfg = TIMES[t];
  if (!cfg) notFound();
  return <SpecialistsTeam key={t} ids={cfg.ids} title={cfg.title} subtitle={cfg.subtitle} autopilot={cfg.autopilot} />;
}
