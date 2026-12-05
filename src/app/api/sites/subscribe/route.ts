import { api, body } from "@/lib/api";
import { createSiteSubscription } from "@/lib/sites";

export const maxDuration = 26;

// Usado pela Netlify Function asaas-create-subscription: cria/busca o cliente no Asaas, cria a assinatura
// mensal (billingType UNDEFINED, ciclo MONTHLY, vencimento hoje) e devolve o invoiceUrl da 1ª cobrança.
export const POST = api(async (req) => {
  const b = await body<{ siteId: string; document?: string; cpfCnpj?: string; email?: string }>(req);
  const r = await createSiteSubscription(b.siteId, { document: b.document ?? b.cpfCnpj, email: b.email });
  return { invoiceUrl: r.invoiceUrl, status: r.site.status, subscriptionId: r.site.asaasSubscriptionId };
}, { module: "sites" });
