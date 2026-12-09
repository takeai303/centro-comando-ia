import { LegalPage, CONTATO } from "@/components/LegalPage";

export const metadata = { title: "Política de Privacidade · Scala AI" };

export default function Privacidade() {
  return (
    <LegalPage title="Política de Privacidade" updated="9 de dezembro de 2026">
      <p>A Scala AI é uma plataforma de tecnologia (SaaS) de marketing e vendas. Esta política explica quais dados tratamos, para quê e quais são os seus direitos, de acordo com a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).</p>
      <h2>1. Quem somos</h2>
      <p>Scala AI, responsável pela plataforma disponível em centro-comando-ia-production.up.railway.app. Contato do encarregado de dados: <a className="text-[#1565c0] underline" href={`mailto:${CONTATO}`}>{CONTATO}</a>.</p>
      <h2>2. Dados que tratamos</h2>
      <ul>
        <li><b>Dados da conta:</b> nome, e-mail, telefone e dados da empresa informados no cadastro.</li>
        <li><b>Dados de atendimento:</b> mensagens trocadas com os clientes do usuário pelo WhatsApp, Instagram Direct e Messenger, para que a inteligência artificial responda e organize o CRM.</li>
        <li><b>Dados da Meta (Facebook e Instagram), somente com a sua autorização:</b> nome do perfil, Páginas que você administra, conta profissional do Instagram ligada à Página, mensagens recebidas pela Página e pelo Instagram, contas de anúncio, campanhas, métricas de anúncios e leads de formulários.</li>
        <li><b>Dados de pagamento:</b> processados pelo Asaas; não armazenamos números de cartão.</li>
        <li><b>Dados técnicos:</b> registros de acesso, endereço IP e informações do navegador, para segurança.</li>
      </ul>
      <h2>3. Para que usamos</h2>
      <ul>
        <li>Responder automaticamente às mensagens dos clientes do usuário e registrar as conversas no CRM.</li>
        <li>Mostrar e analisar o desempenho das campanhas de anúncio e criar campanhas somente quando o usuário pedir.</li>
        <li>Receber leads de formulários de anúncio no CRM do usuário.</li>
        <li>Cobrança, suporte, segurança e cumprimento de obrigações legais.</li>
      </ul>
      <p>Não vendemos dados pessoais e não usamos dados recebidos da Meta para fins de publicidade própria nem os compartilhamos com terceiros, exceto os provedores necessários para o serviço funcionar (hospedagem, inteligência artificial e pagamento), sob contrato e sigilo.</p>
      <h2>4. Dados da Meta</h2>
      <p>O uso de dados recebidos das plataformas da Meta segue os Termos da Plataforma da Meta e as Políticas do Desenvolvedor. O acesso fica limitado ao necessário para as funções que você ativou e pode ser removido a qualquer momento no painel (botão Desconectar) ou nas configurações do Facebook, em Integrações Comerciais.</p>
      <h2>5. Armazenamento e segurança</h2>
      <p>Os dados ficam em servidores na nuvem, com acesso restrito, separação por cliente e chaves de acesso guardadas com criptografia (AES-256). Mantemos os dados enquanto a conta estiver ativa ou pelo prazo exigido por lei.</p>
      <h2>6. Seus direitos</h2>
      <p>Você pode pedir confirmação, acesso, correção, portabilidade, anonimização ou exclusão dos seus dados e revogar consentimentos, pelo e-mail <a className="text-[#1565c0] underline" href={`mailto:${CONTATO}`}>{CONTATO}</a>. Veja também a página de <a className="text-[#1565c0] underline" href="/exclusao-de-dados">Exclusão de Dados</a>.</p>
      <h2>7. Alterações</h2>
      <p>Esta política pode ser atualizada. A data da última atualização fica sempre no topo desta página.</p>
    </LegalPage>
  );
}
