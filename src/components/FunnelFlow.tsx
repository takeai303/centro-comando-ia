// Prévia do funil em fluxo: cada etapa (página, checkout) com setas, e as automações que rodam por trás
// (lead no CRM, parabéns, oferta extra, recuperação de quem não comprou por WhatsApp e e-mail).
import { ArrowDown, ArrowRight, CreditCard, FileText, Gift, HeartHandshake, ListChecks, Mail, MessageCircle, PlayCircle, Tag, TrendingDown, TrendingUp, Users } from "lucide-react";

const STEP: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  capture: { label: "Captura", icon: Gift, color: "#0ea5e9" },
  quiz: { label: "Quiz SPIN", icon: ListChecks, color: "#8b5cf6" },
  sales: { label: "Página de Vendas", icon: FileText, color: "#f97316" },
  vsl: { label: "Vídeo de Vendas", icon: PlayCircle, color: "#ef4444" },
  checkout: { label: "Checkout Pix/Cartão", icon: CreditCard, color: "#16a34a" },
  upsell: { label: "Oferta Extra", icon: TrendingUp, color: "#eab308" },
  downsell: { label: "Oferta Mais Barata", icon: TrendingDown, color: "#f59e0b" },
  thanks: { label: "Obrigado", icon: HeartHandshake, color: "#14b8a6" },
};

function Node({ k, i, compact }: { k: string; i: number; compact?: boolean }) {
  const s = STEP[k] ?? { label: k, icon: FileText, color: "#64748b" };
  const I = s.icon;
  return (
    <div className={`relative flex flex-col items-center rounded-2xl border bg-panel text-center shadow-sm ${compact ? "w-[78px] p-1.5" : "w-full min-w-[104px] flex-1 p-2.5 md:w-auto"}`} style={{ borderColor: `${s.color}66` }}>
      <span className="absolute -left-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-black text-white" style={{ background: s.color }}>{i + 1}</span>
      <span className={`mb-1 flex items-center justify-center rounded-lg ${compact ? "h-7 w-7" : "h-9 w-9"}`} style={{ background: `${s.color}22`, color: s.color }}><I className={compact ? "h-4 w-4" : "h-5 w-5"} /></span>
      <b className={`${compact ? "text-[9.5px]" : "text-[11px]"} leading-tight`}>{s.label}</b>
    </div>
  );
}

function Auto({ icon: I, color, title, items }: { icon: React.ElementType; color: string; title: string; items: string[] }) {
  return (
    <div className="rounded-xl border border-dashed p-2.5" style={{ borderColor: `${color}88`, background: `${color}0d` }}>
      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold" style={{ color }}><I className="h-3.5 w-3.5" /> {title}</div>
      <ul className="space-y-0.5 text-[11px] text-muted">{items.map((t) => <li key={t}>• {t}</li>)}</ul>
    </div>
  );
}

export function FunnelFlow({ steps, compact }: { steps: string[]; compact?: boolean }) {
  const lead = steps.includes("capture") || steps.includes("quiz");
  const pay = steps.includes("checkout");
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-panel-2 p-3">
      {compact ? (
        // Dentro do cartão do modelo: etapas em linha que quebram, sem sair do cartão
        <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
          {steps.map((k, i) => (
            <div key={`${k}${i}`} className="flex items-center gap-1">
              <Node k={k} i={i} compact />
              {i < steps.length - 1 && <ArrowRight className="h-3 w-3 shrink-0 text-muted" />}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1.5 md:flex-row md:items-stretch">
          {steps.map((k, i) => (
            <div key={`${k}${i}`} className="flex w-full min-w-0 flex-col items-center gap-1.5 md:flex-1 md:flex-row">
              <Node k={k} i={i} />
              {i < steps.length - 1 && <><ArrowDown className="h-4 w-4 shrink-0 text-muted md:hidden" /><ArrowRight className="hidden h-4 w-4 shrink-0 self-center text-muted md:block" /></>}
            </div>
          ))}
        </div>
      )}
      {!compact && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {lead && <Auto icon={Users} color="#0ea5e9" title="Lead capturado" items={["Entra no CRM com nome, WhatsApp e e-mail", "Etiqueta do funil para disparos", "IA de atendimento já pode conversar"]} />}
          {pay && <Auto icon={MessageCircle} color="#16a34a" title="Comprou" items={["Parabéns + acesso no WhatsApp e e-mail", ...(steps.includes("upsell") ? ["Mostra a oferta extra na hora"] : []), "Vira cliente no CRM"]} />}
          {pay && <Auto icon={Mail} color="#ef4444" title="Não comprou (recuperação)" items={["WhatsApp em 15 minutos", "E-mail + WhatsApp em 24 horas", "Último aviso em 72 horas", "Salvo no CRM: etiqueta Checkout abandonado"]} />}
          {!pay && <Auto icon={Tag} color="#8b5cf6" title="Depois da captura" items={["Contato salvo para disparos de WhatsApp, SMS e e-mail", "Vendedor ou IA chama no WhatsApp"]} />}
        </div>
      )}
    </div>
  );
}
