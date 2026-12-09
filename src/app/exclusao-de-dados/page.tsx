import { LegalPage, CONTATO } from "@/components/LegalPage";

export const metadata = { title: "Exclusão de Dados · Scala AI" };

export default function Exclusao() {
  return (
    <LegalPage title="Como excluir os seus dados" updated="9 de dezembro de 2026">
      <p>Você pode remover a conexão com o Facebook e o Instagram e pedir a exclusão dos seus dados a qualquer momento.</p>
      <h2>1. Remover o acesso do Facebook e do Instagram</h2>
      <ul>
        <li>No painel da Scala AI: <b>Tráfego Pago → Desconectar</b> e, nas telas Instagram e Facebook, remova a conexão.</li>
        <li>No Facebook: <b>Configurações e privacidade → Configurações → Integrações Comerciais</b>, selecione <b>Scala AI</b> e clique em <b>Remover</b>.</li>
      </ul>
      <h2>2. Pedir a exclusão completa dos dados</h2>
      <p>Envie um e-mail para <a className="text-[#1565c0] underline" href={`mailto:${CONTATO}?subject=Exclusão de dados`}>{CONTATO}</a> com o assunto <b>Exclusão de dados</b>, informando o e-mail da sua conta (ou o nome do seu perfil do Facebook/Instagram). Confirmamos o pedido e excluímos os dados em até 30 dias, mantendo apenas o que a lei obriga a guardar.</p>
    </LegalPage>
  );
}
