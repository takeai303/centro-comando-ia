import { api, body } from "@/lib/api";
import { enrichProfiles } from "@/lib/intel";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export const POST = api(async (req) => {
  const b = await body<{ usernames?: string[] }>(req);
  return enrichProfiles(Array.isArray(b.usernames) ? b.usernames.map(String) : []);
}, { module: "especialistas" });
