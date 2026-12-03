import { api } from "@/lib/api";
import { listEmails, type Account, type Folder } from "@/lib/email";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = api(async (req) => {
  const sp = new URL(req.url).searchParams;
  return listEmails((sp.get("folder") as Folder) || "inbox", (sp.get("account") as Account) || undefined, 25);
}, { module: "emails" });
