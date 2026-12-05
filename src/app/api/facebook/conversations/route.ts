import { api } from "@/lib/api";
import { getConfig } from "@/lib/settings";
import { listMessengerConversations } from "@/lib/facebook";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const cfg = await getConfig();
  if (!cfg.FB_PAGE_ID || !cfg.FB_PAGE_TOKEN) return { connected: false, conversations: [] };
  return { connected: true, conversations: await listMessengerConversations() };
}, { module: "instagram" });
