// Contexto da organização (tenant) da requisição atual.
// Tudo que roda dentro de withOrg() só enxerga dados daquela organização.
import { AsyncLocalStorage } from "node:async_hooks";

type Store = { orgId?: string; bypass?: boolean };
// Uma única instância por processo (o cliente do banco também é único, guardado em globalThis):
// assim o contexto vale em qualquer parte do servidor, inclusive no agendador interno.
const g = globalThis as unknown as { __tenantStorage?: AsyncLocalStorage<Store> };
export const tenantStorage: AsyncLocalStorage<Store> = (g.__tenantStorage ??= new AsyncLocalStorage<Store>());

export function withOrg<T>(orgId: string, fn: () => Promise<T>): Promise<T> {
  if (!orgId) throw new Error("organizationId obrigatório");
  return tenantStorage.run({ orgId }, async () => await fn()); // await aqui: promessas "preguiçosas" do Prisma executam dentro do contexto
}

// Uso restrito: rotinas de sistema que precisam localizar a organização (ex.: webhooks)
export function withSystem<T>(fn: () => Promise<T>): Promise<T> {
  return tenantStorage.run({ bypass: true }, async () => await fn());
}

export function currentOrgId(): string {
  const id = tenantStorage.getStore()?.orgId;
  if (!id) throw new Error("Nenhuma organização no contexto da requisição.");
  return id;
}

export { MODULES, ALL_MODULES, type ModuleId } from "./modules";
