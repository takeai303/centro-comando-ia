import { NextResponse } from "next/server";
import { getSession } from "./auth";

type Handler = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<unknown>;

// Envolve rotas de API: exige login e devolve erros em JSON
export function api(handler: Handler, opts: { public?: boolean } = {}) {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    try {
      if (!opts.public) {
        const session = await getSession();
        if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
      }
      const result = await handler(req, ctx);
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error("[api]", message);
      return NextResponse.json({ error: message }, { status: 400 });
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
