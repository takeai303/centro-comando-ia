import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const app = await getContext();
  if (!app) redirect("/login");
  if (!["whatsapp", "instagram", "crm"].some((m) => app.modules.includes(m as never))) redirect("/");
  return <>{children}</>;
}
