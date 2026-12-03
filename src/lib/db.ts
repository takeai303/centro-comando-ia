import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// DATABASE_URL (Neon/Supabase) tem prioridade; senão usa a Netlify Database (NETLIFY_DB_URL).
export function databaseUrl(): string {
  const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL;
  if (!url) throw new Error("Banco de dados não configurado: defina DATABASE_URL ou ative a Netlify Database.");
  return url;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const url = databaseUrl();
  const ssl = url.includes("localhost") || url.includes("127.0.0.1") ? undefined : { rejectUnauthorized: false };
  const adapter = new PrismaPg({ connectionString: url, ssl, max: 3 });
  return new PrismaClient({ adapter });
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_t, prop) {
    if (!globalForPrisma.prisma) globalForPrisma.prisma = createClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (globalForPrisma.prisma as any)[prop];
  },
});

export async function logActivity(module: string, message: string, level: "info" | "warn" | "error" = "info") {
  try {
    await prisma.activityLog.create({ data: { module, message, level } });
  } catch {
    /* log nunca derruba a requisição */
  }
}
