import { NextResponse } from "next/server";
import { getContext, CONTADOR_API, type AppContext } from "./auth";
import { withOrg, type ModuleId } from "./context";

type Ctx = { params: Promise<Record<string, string>> };
type Handler = (req: Request, ctx: Ctx, app: AppContext) => Promise<unknown>;

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Envolve rotas de API: exige login, aplica o isolamento da organização,
// confere módulo liberado e (opcional) exige Super Admin.
export function api(handler: Handler, opts: { module?: ModuleId | ModuleId[]; superAdmin?: boolean } = {}) {
  return async (req: Request, ctx: Ctx) => {
    try {
      const app = await getContext();
      if (!app) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
      if (app.role === "contador") {
        const path = new URL(req.url).pathname;
        const allowed = CONTADOR_API.some((p) => path === p || path.startsWith(p + "/"));
        if (req.method !== "GET" || !allowed) return NextResponse.json({ error: "Perfil Contador: acesso somente leitura." }, { status: 403 });
      }
      if (opts.superAdmin && (!app.isSuperAdmin || app.impersonating)) return NextResponse.json({ error: "Apenas o Super Admin." }, { status: 403 });
      const need = opts.module ? (Array.isArray(opts.module) ? opts.module : [opts.module]) : [];
      if (need.length && !need.some((m) => app.modules.includes(m))) return NextResponse.json({ error: "Módulo não liberado para esta conta." }, { status: 403 });
      const result = await withOrg(app.orgId, () => handler(req, ctx, app));
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (e) {
      let message = e instanceof Error ? e.message : String(e);
      console.error("[api]", message);
      if ((e as { code?: string })?.code === "P2025" || /required but not found|No record was found/i.test(message)) {
        return NextResponse.json({ error: "Registro não encontrado." }, { status: 404 });
      }
      if (message.includes("Invalid `prisma.")) message = "Erro ao acessar o banco de dados.";
      return NextResponse.json({ error: message }, { status: e instanceof HttpError ? e.status : 400 });
    }
  };
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}
