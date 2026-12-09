import { LegalPage, CONTATO } from "@/components/LegalPage";

export const metadata = { title: "Termos de Serviço · Scala AI" };

export default function Termos() {
  return (
    <LegalPage title="Termos de Serviço" updated="9 de dezembro de 2026">
      <p>Ao usar a Scala AI, você concorda com estes termos.</p>
      <h2>1. O serviço</h2>
      <p>A Scala AI oferece, por assinatura, um painel de marketing e vendas com inteligência artificial: atendimento automático, CRM, agenda, prospecção, disparos, tráfego pago, sites, gestão financeira e de equipe, conforme o plano contratado.</p>
      <h2>2. Conta e responsabilidades</h2>
      <ul>
        <li>Você é responsável pelas informações cadastradas, pelo uso da sua conta e pelo conteúdo enviado aos seus clientes.</li>
        <li>Você deve ter autorização para contatar as pessoas da sua base e respeitar a LGPD, as regras do WhatsApp, da Meta e de outras plataformas conectadas.</li>
        <li>É proibido usar a plataforma para spam, golpes, conteúdo ilegal ou que viole direitos de terceiros.</li>
      </ul>
      <h2>3. Integrações de terceiros</h2>
      <p>Recursos que dependem de WhatsApp, Meta (Facebook e Instagram), Google, Asaas e provedores de IA estão sujeitos às regras e à disponibilidade dessas empresas. As campanhas de anúncio só são criadas ou publicadas quando você pede e aprova.</p>
      <h2>4. Pagamento e cancelamento</h2>
      <p>Os planos são cobrados de forma recorrente pelo Asaas. Você pode cancelar quando quiser; o acesso continua até o fim do período pago. Garantia de 7 dias conforme a oferta.</p>
      <h2>5. Limitação de responsabilidade</h2>
      <p>As respostas e análises da inteligência artificial são de apoio e devem ser revisadas. Orientações dos consultores jurídico e contábil de IA são gerais e não substituem advogado ou contador registrados.</p>
      <h2>6. Contato</h2>
      <p><a className="text-[#1565c0] underline" href={`mailto:${CONTATO}`}>{CONTATO}</a></p>
    </LegalPage>
  );
}
