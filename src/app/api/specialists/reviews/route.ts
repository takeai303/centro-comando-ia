import { api } from "@/lib/api";
import { listReviews } from "@/lib/supervisor";

export const dynamic = "force-dynamic";

// Notas que o Thiago (Estrategista) deu para as entregas de um especialista
export const GET = api(async (req) => listReviews(new URL(req.url).searchParams.get("id") || ""), { module: "especialistas" });
