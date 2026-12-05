import { api } from "@/lib/api";
import { teamMembers } from "@/lib/team";

export const dynamic = "force-dynamic";

export const GET = api(async (_req, _ctx, app) => ({ me: app.userId, members: await teamMembers() }));
