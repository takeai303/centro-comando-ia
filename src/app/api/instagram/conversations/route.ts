import { api } from "@/lib/api";
import { getConfig } from "@/lib/settings";
import { listConversations } from "@/lib/instagram-login";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const cfg = await getConfig();
  if (!cfg.META_ACCESS_TOKEN || !cfg.INSTAGRAM_BUSINESS_ID) return { connected: false, username: "", conversations: [] };
  return { connected: true, username: cfg.IG_USERNAME || "", conversations: await listConversations() };
}, { module: "instagram" });
