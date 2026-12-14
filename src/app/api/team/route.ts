import { api } from "@/lib/api";
import { liveSessions, teamMembers } from "@/lib/team";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";

export const GET = api(async (_req, _ctx, app) => ({ me: app.userId, members: await teamMembers(), live: await liveSessions(currentOrgId()).catch(() => []) }));
