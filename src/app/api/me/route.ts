import { api } from "@/lib/api";

export const dynamic = "force-dynamic";
export const GET = api(async (_req, _ctx, app) => app);
