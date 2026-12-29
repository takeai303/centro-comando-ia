// "Abre os funis", "entra no financeiro", "me mostra a agenda": descobre a tela pedida sem depender da IA.
// Assim o painel abre a função certa mesmo quando a IA só responde e esquece de abrir.
const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const P = "(pra|para|pro|no|na|nos|nas|ao)";
const INTENT = new RegExp(`\\b(abr[aei]r?|abre|mostr[ae]r?|me mostra|ir ${P}|vai ${P}|va ${P}|entr[ae]r?|acess[ae]r?|lev[ae] ${P}|me leva|navega|quero ver|cade|onde fica|volta ${P}|nao (esta|abriu|foi|entrou|mudou))\\b`);
const MAP: [RegExp, string][] = [
  [/funi[ls]/, "/funis"], [/financeir|asaas|cobranca/, "/financeiro"], [/contabil|contador/, "/contabil"],
  [/conversas?/, "/crm?view=conversas"], [/\bcrm\b|kanban/, "/crm"], [/agenda|calendario/, "/agenda"], [/metrica/, "/metricas"],
  [/vitrine|estoque/, "/vitrine"], [/criacao de sites|\bsites?\b|desenvolvedor|programador/, "/time/marketing?e=dev"], [/espiao|inteligencia/, "/inteligencia"], [/trafego|anuncio/, "/trafego"],
  [/disparo.*sms|\bsms\b/, "/prospeccao?canal=sms"], [/disparo/, "/prospeccao?canal=whatsapp"], [/e-?mail marketing|e-?mails? em massa/, "/email-marketing"],
  [/cnae/, "/prospeccao?captar=cnae"], [/importar/, "/prospeccao?captar=file"], [/prospec/, "/prospeccao?captar=google"],
  [/linkedin/, "/linkedin"], [/reels/, "/reels"], [/escritorio/, "/escritorio"], [/time de vendas|agentes?\b|vendedores de ia/, "/agentes"],
  [/treinamento|prompt/, "/treinamento"], [/especialista|time de marketing/, "/time/marketing"], [/juridic/, "/time/juridico"], [/contador|contabil/, "/time/financeiro"], [/recrut|\brh\b/, "/agentes?tipo=rh"], [/equipe|comiss/, "/equipe"],
  [/configurac/, "/configuracoes"], [/integrac/, "/integracoes"], [/tutoria/, "/tutoriais"], [/meu plano|assinatura|upgrade/, "/assinatura"],
  [/marketing/, "/marketing"], [/(conectar|conexao|ligar|qr).*whatsapp|whatsapp.*(conectar|conexao|qr)/, "/whatsapp"], [/instagram/, "/instagram"], [/facebook|messenger/, "/facebook"],
  [/centro de comando|inicio|tela inicial|pagina inicial/, "/"],
];

export function screenFromText(text: string): string | undefined {
  const t = norm(text);
  if (!INTENT.test(t)) return undefined;
  for (const [re, path] of MAP) if (re.test(t)) return path;
  return undefined;
}
