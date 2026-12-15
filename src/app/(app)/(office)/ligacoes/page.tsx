import { PhoneCall, CalendarCheck, Mic, Users } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui";

// Em breve: ligações por IA humanizada para o time de vendas
export default function Ligacoes() {
  const items = [
    [PhoneCall, "Liga para os seus leads", "Assim que um lead chega (anúncio, site, disparo), a IA liga na hora, enquanto o interesse está quente."],
    [Mic, "Voz humanizada", "Conversa natural por voz, com a mesma inteligência e o mesmo roteiro de vendas do WhatsApp."],
    [CalendarCheck, "Marca a reunião", "Qualifica, quebra objeções e agenda direto na sua Google Agenda, com o link do Meet."],
    [Users, "Para o seu time de vendas", "O resumo e a gravação de cada ligação ficam no CRM, para o seu vendedor continuar de onde a IA parou."],
  ] as const;
  return (
    <>
      <PageHeader title="Ligações com IA" subtitle="Em breve no seu painel: uma IA humanizada que liga para os seus leads e trabalha junto com o seu time de vendas." />
      <div className="mb-4 inline-flex rounded-full bg-accent/15 px-3 py-1 text-xs font-bold text-accent">🚀 EM BREVE</div>
      <div className="grid gap-3 md:grid-cols-2">
        {items.map(([I, t, d]) => (
          <Card key={t}><div className="flex gap-3"><I className="h-6 w-6 shrink-0 text-accent" /><div><b>{t}</b><p className="mt-1 text-sm text-muted">{d}</p></div></div></Card>
        ))}
      </div>
      <Card className="mt-4"><p className="text-sm"><b>Quem vai ter:</b> incluso no plano <b>Grande Empresa &amp; Agência</b>. No plano <b>Pequena e Média Empresa</b>, como adicional por conexão. Avisaremos aqui e no seu WhatsApp quando liberar.</p></Card>
    </>
  );
}
