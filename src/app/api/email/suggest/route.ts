import { api, body } from "@/lib/api";
import { getEmail } from "@/lib/email";
import { suggestEmailReply } from "@/lib/agents";

export const maxDuration = 60;

export const POST = api(async (req) => {
  const { id } = await body<{ id: string }>(req);
  return suggestEmailReply(await getEmail(id));
}, { module: "emails" });
