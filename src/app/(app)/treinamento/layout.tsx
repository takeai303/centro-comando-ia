import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const app = await getContext();
  if (!app) redirect("/login");
  if (!app.modules.includes("whatsapp") && !app.modules.includes("instagram")) redirect("/");
  return <>{children}</>;
}
