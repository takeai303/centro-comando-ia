import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { tenantStorage, currentOrgId } from "./context";

/* eslint-disable @typescript-eslint/no-explicit-any */

// DATABASE_URL (Neon/Supabase) tem prioridade; senão usa a Netlify Database (NETLIFY_DB_URL).
export function databaseUrl(): string {
  const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL;
  if (!url) throw new Error("Banco de dados não configurado: defina DATABASE_URL ou ative a Netlify Database.");
  return url;
}

// Tabelas isoladas por organização (também protegidas por RLS no Postgres)
const TENANT_MODELS = new Set(["Setting", "Approval", "Campaign", "StoredImage", "Payment", "WebhookEvent", "ActivityLog", "CrmStage", "CrmTag", "Contact", "ChatMessage", "AgentMedia", "ScheduledPost", "InfinitePayOrder", "Seller", "ProspectLead", "BroadcastCampaign", "BroadcastItem", "SiteClient", "Product", "AiAgent", "WaConnection", "Sale", "TeamMessage", "ProductMedia", "MediaChunk", "PushSubscription", "CheckoutLink", "EmailCampaign", "EmailRecipient", "ProductOrder", "Funnel", "SellerPayout", "StockMove", "SpecialistJob", "Reel", "IgPost"]);
const NO_WHERE = new Set(["create", "createMany", "createManyAndReturn"]);

function scopeArgs(operation: string, args: any, orgId: string) {
  const a = { ...(args ?? {}) };
  if (!NO_WHERE.has(operation)) a.where = { ...(a.where ?? {}), organizationId: orgId };
  if (operation === "create") a.data = { ...a.data, organizationId: orgId };
  if (operation === "createMany" || operation === "createManyAndReturn") {
    a.data = (Array.isArray(a.data) ? a.data : [a.data]).map((d: any) => ({ ...d, organizationId: orgId }));
  }
  if (operation === "upsert") {
    a.create = { ...a.create, organizationId: orgId };
    if (a.update) delete a.update.organizationId;
  }
  if ((operation === "update" || operation === "updateMany" || operation === "updateManyAndReturn") && a.data) {
    a.data = { ...a.data };
    delete a.data.organizationId;
  }
  return a;
}

function createClient() {
  const url = databaseUrl();
  const ssl = url.includes("localhost") || url.includes("127.0.0.1") ? undefined : { rejectUnauthorized: false };
  const base = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, ssl, max: 3 }) });

  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!TENANT_MODELS.has(model)) return query(args);
          const store = tenantStorage.getStore();
          if (store?.bypass) {
            const [, r] = await base.$transaction([base.$executeRaw`SELECT set_config('app.bypass_rls', 'on', TRUE)`, query(args)]);
            return r;
          }
          if (!store?.orgId) throw new Error(`Acesso negado: ${model} sem organização no contexto.`);
          // 1ª barreira: filtro no app. 2ª barreira: RLS no Postgres (app.org_id na mesma transação).
          const [, r] = await base.$transaction([
            base.$executeRaw`SELECT set_config('app.org_id', ${store.orgId}, TRUE)`,
            query(scopeArgs(operation, args, store.orgId)),
          ]);
          return r;
        },
      },
    },
  });
}

type Client = ReturnType<typeof createClient>;
const globalForPrisma = globalThis as unknown as { prisma?: Client };

export const prisma: Client = new Proxy({} as Client, {
  get(_t, prop) {
    if (!globalForPrisma.prisma) globalForPrisma.prisma = createClient();
    return (globalForPrisma.prisma as any)[prop];
  },
});

export async function logActivity(module: string, message: string, level: "info" | "warn" | "error" = "info") {
  try {
    await prisma.activityLog.create({ data: { organizationId: currentOrgId(), module, message, level } });
  } catch {
    /* log nunca derruba a requisição */
  }
}
