import { redirect } from "next/navigation";
import { requireAnyModule } from "@/lib/guards";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const app = await requireAnyModule(["financeiro"]);
  if (app.role === "contador") redirect("/contabil");
  return <>{children}</>;
}
