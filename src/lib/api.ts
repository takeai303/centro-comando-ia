import { NextResponse } from "next/server";
import { getContext, type AppContext } from "./auth";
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
export function api(handler: Handler, opts: { module?: ModuleId; superAdmin?: boolean } = {}) {
  return async (req: Request, ctx: Ctx) => {
    try {
      const app = await getContext();
      if (!app) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
      if (opts.superAdmin && (!app.isSuperAdmin || app.impersonating)) return NextResponse.json({ error: "Apenas o Super Admin." }, { status: 403 });
      if (opts.module && !app.modules.includes(opts.module)) return NextResponse.json({ error: "Módulo não liberado para esta conta." }, { status: 403 });
      const result = await withOrg(app.orgId, () => handler(req, ctx, app));
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error("[api]", message);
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
